// scripts/qdrant-lexique.mjs — Vanessa API
// Indexe le LEXIQUE de Vanessa (table vanessa_knowledge, catégorie « lexique », entrées actives) dans Qdrant,
// collection « vanessa_lexique » (même cluster que Ça Parle, collection à part). Relançable sans risque :
// à relancer après chaque ajout/modification d'expressions dans la console Ça Parle.
// Sans option : affiche ce qui serait fait. Avec --apply : applique. --recreate : repart de zéro.
//
//   read -rsp "Clé API Appwrite : " APPWRITE_API_KEY; echo; export APPWRITE_API_KEY
//   read -rsp "Clé Qdrant : " QDRANT_API_KEY; echo; export QDRANT_API_KEY
//   export QDRANT_URL="https://...:6333"
//   node scripts/qdrant-lexique.mjs [--apply] [--recreate]
import { createHash } from 'node:crypto';

const APPLY = process.argv.includes('--apply');
const RECREATE = process.argv.includes('--recreate');
const ENDPOINT = (process.env.APPWRITE_ENDPOINT || 'https://fra.cloud.appwrite.io/v1').replace(/\/$/, '');
const PROJECT = process.env.APPWRITE_PROJECT_ID || '6aa82753000207bcf985';
const DB = process.env.DATABASE_ID || '687f47880032f0fd275f';
const COLLECTION = process.env.VANESSA_LEXIQUE_COLLECTION || 'vanessa_lexique';
const DENSE = 'dense';
const MODEL = 'intfloat/multilingual-e5-small';

for (const v of ['QDRANT_URL', 'QDRANT_API_KEY', 'APPWRITE_API_KEY']) {
    if (!process.env[v]) {
        console.error(`Variable manquante : ${v}`);
        process.exit(1);
    }
}

async function appwrite(path) {
    const res = await fetch(`${ENDPOINT}${path}`, {
        headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': process.env.APPWRITE_API_KEY },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(`Appwrite ${path} → ${res.status} ${json.message || ''}`), { status: res.status });
    return json;
}

async function qdrant(method, path, body, timeoutMs = 30000) {
    const url = process.env.QDRANT_URL.replace(/\/+$/, '');
    const res = await fetch(`${url}${path}`, {
        method,
        headers: { 'api-key': process.env.QDRANT_API_KEY, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) throw Object.assign(new Error(`Qdrant ${method} ${path} → ${res.status} : ${text.slice(0, 300)}`), { status: res.status });
    return text ? JSON.parse(text) : {};
}

const pointId = (docId) => {
    const b = Buffer.from(createHash('sha1').update(`vanessa-lexique:${docId}`).digest().subarray(0, 16));
    b[6] = (b[6] & 0x0f) | 0x50;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = b.toString('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

// 1. Retrouver la table des connaissances (par son nom, ou COLLECTION_VANESSA_KNOWLEDGE si fournie).
let knowledgeId = process.env.COLLECTION_VANESSA_KNOWLEDGE;
if (!knowledgeId) {
    const list = await appwrite(`/databases/${DB}/collections?queries[]=${encodeURIComponent('{"method":"limit","values":[100]}')}`);
    const found = list.collections.find((c) => c.name === 'vanessa_knowledge');
    if (!found) {
        console.error('Table « vanessa_knowledge » introuvable. Donne son identifiant : COLLECTION_VANESSA_KNOWLEDGE=...');
        process.exit(1);
    }
    knowledgeId = found.$id;
}
console.log(`Table des connaissances : ${knowledgeId}`);

// 2. Lire le lexique actif.
const q = (o) => `queries[]=${encodeURIComponent(JSON.stringify(o))}`;
const entries = [];
let cursor = null;
for (;;) {
    const parts = [q({ method: 'equal', attribute: 'active', values: [true] }), q({ method: 'equal', attribute: 'category', values: ['lexique'] }), q({ method: 'limit', values: [100] })];
    if (cursor) parts.push(q({ method: 'cursorAfter', values: [cursor] }));
    const r = await appwrite(`/databases/${DB}/collections/${knowledgeId}/documents?${parts.join('&')}`);
    entries.push(...r.documents);
    if (r.documents.length < 100) break;
    cursor = r.documents[r.documents.length - 1].$id;
}
const chars = entries.reduce((n, e) => n + String(e.content || '').length, 0);
console.log(`${entries.length} expression(s) actives (${chars} caractères ≈ ${Math.round(chars / 3.5)} jetons si tout était envoyé)`);

// 3. Collection Qdrant.
console.log(`Connecté à Qdrant ${(await qdrant('GET', '/')).version}`);
let exists = true;
try {
    await qdrant('GET', `/collections/${COLLECTION}`);
} catch (e) {
    if (e.status === 404) exists = false;
    else throw e;
}
if (exists && RECREATE) {
    if (APPLY) await qdrant('DELETE', `/collections/${COLLECTION}?wait=true`);
    console.log(`${APPLY ? 'fait    ' : 'à faire '}: supprimer ${COLLECTION}`);
    exists = false;
}
if (!exists) {
    if (APPLY) {
        await qdrant('PUT', `/collections/${COLLECTION}?wait=true`, { vectors: { [DENSE]: { size: 384, distance: 'Cosine' } } });
        await qdrant('PUT', `/collections/${COLLECTION}/index?wait=true`, {
            field_name: 'search_text',
            field_schema: {
                type: 'text', tokenizer: 'word', lowercase: true, ascii_folding: true, min_token_len: 2,
                stemmer: { type: 'snowball', language: 'french' }, stopwords: 'french', scoring: { type: 'bm25' },
            },
        });
    }
    console.log(`${APPLY ? 'fait    ' : 'à faire '}: créer ${COLLECTION} + index de recherche par mots`);
} else console.log(`ok      : ${COLLECTION} existe déjà`);

// 4. (Ré)indexer + retirer les expressions supprimées/désactivées.
const wanted = new Set(entries.map((e) => pointId(e.$id)));
if (APPLY) {
    for (let i = 0; i < entries.length; i += 16) {
        const points = entries.slice(i, i + 16).map((e) => {
            const text = String(e.content || '').trim();
            return { id: pointId(e.$id), payload: { docId: e.$id, content: text, search_text: text }, vector: { [DENSE]: { text, model: MODEL } } };
        });
        await qdrant('PUT', `/collections/${COLLECTION}/points?wait=true`, { points }, 60000);
    }
}
console.log(`${APPLY ? 'fait    ' : 'à faire '}: ${entries.length} expression(s) indexée(s)`);

if (exists || APPLY) {
    const stale = [];
    let offset;
    try {
        for (;;) {
            const r = await qdrant('POST', `/collections/${COLLECTION}/points/scroll`, { limit: 250, with_vector: false, with_payload: false, ...(offset ? { offset } : {}) });
            for (const p of r.result.points) if (!wanted.has(p.id)) stale.push(p.id);
            offset = r.result.next_page_offset;
            if (!offset) break;
        }
    } catch (e) {
        if (e.status !== 404) throw e;
    }
    if (stale.length && APPLY) await qdrant('POST', `/collections/${COLLECTION}/points/delete?wait=true`, { points: stale });
    console.log(`${APPLY ? 'fait    ' : 'à faire '}: ${stale.length} expression(s) obsolète(s) retirée(s)`);
}
if (!APPLY) console.log('\nRien n’a été modifié. Relancez avec --apply pour appliquer.');
