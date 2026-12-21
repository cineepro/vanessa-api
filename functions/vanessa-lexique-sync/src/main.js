// functions/vanessa-lexique-sync/src/main.js — Vanessa API
// Garde l'index Qdrant « vanessa_lexique » à jour, sans aucune intervention :
//   - PAR ÉVÉNEMENT : à chaque création / modification / suppression d'une note de vanessa_knowledge,
//     si c'est une expression du lexique, elle est ajoutée, mise à jour ou retirée de Qdrant ;
//   - PAR PLANNING (chaque nuit) ou à l'exécution manuelle : resynchronisation complète — crée la collection
//     si besoin, indexe tout le lexique actif et retire les expressions disparues. C'est le filet de sécurité.
// Variables : QDRANT_URL, QDRANT_API_KEY (Secret), DATABASE_ID, COLLECTION_VANESSA_KNOWLEDGE,
//             VANESSA_LEXIQUE_COLLECTION (facultatif, défaut vanessa_lexique).
// Droits de la fonction (scopes) : documents.read. Exécution : personne (jamais appelée par un client).
import { createHash } from 'node:crypto';

const COLLECTION = process.env.VANESSA_LEXIQUE_COLLECTION || 'vanessa_lexique';
const DENSE = 'dense';
const MODEL = 'intfloat/multilingual-e5-small';
const CATEGORY = 'lexique';

async function qdrant(method, path, body, timeoutMs = 30000) {
    const url = String(process.env.QDRANT_URL || '').replace(/\/+$/, '');
    if (!url || !process.env.QDRANT_API_KEY) throw new Error('QDRANT_URL ou QDRANT_API_KEY manquant.');
    let last;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
        const res = await fetch(`${url}${path}`, {
            method,
            headers: { 'api-key': process.env.QDRANT_API_KEY, 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(timeoutMs),
        });
        const text = await res.text();
        if (res.ok) return text ? JSON.parse(text) : {};
        last = Object.assign(new Error(`Qdrant ${method} ${path} → ${res.status} : ${text.slice(0, 300)}`), { status: res.status });
        if (res.status !== 429 && res.status < 500) break;
        await new Promise((r) => setTimeout(r, 1000));
    }
    throw last;
}

export function pointId(docId) {
    const b = Buffer.from(createHash('sha1').update(`vanessa-lexique:${docId}`).digest().subarray(0, 16));
    b[6] = (b[6] & 0x0f) | 0x50;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = b.toString('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function toPoint(doc) {
    const text = String(doc.content || '').trim();
    return { id: pointId(doc.$id), payload: { docId: doc.$id, content: text, search_text: text }, vector: { [DENSE]: { text, model: MODEL } } };
}

/** Une note est indexable si c'est une expression du lexique, active, non vide. */
export const isIndexable = (doc) => doc?.category === CATEGORY && doc.active === true && String(doc.content || '').trim().length > 0;

async function ensureCollection() {
    try {
        await qdrant('GET', `/collections/${COLLECTION}`);
        return false;
    } catch (e) {
        if (e.status !== 404) throw e;
    }
    await qdrant('PUT', `/collections/${COLLECTION}?wait=true`, { vectors: { [DENSE]: { size: 384, distance: 'Cosine' } } });
    await qdrant('PUT', `/collections/${COLLECTION}/index?wait=true`, {
        field_name: 'search_text',
        field_schema: {
            type: 'text', tokenizer: 'word', lowercase: true, ascii_folding: true, min_token_len: 2,
            stemmer: { type: 'snowball', language: 'french' }, stopwords: 'french', scoring: { type: 'bm25' },
        },
    });
    return true;
}

async function readLexicon(req) {
    const endpoint = String(process.env.APPWRITE_FUNCTION_API_ENDPOINT || '').replace(/\/$/, '');
    const headers = {
        'X-Appwrite-Project': process.env.APPWRITE_FUNCTION_PROJECT_ID,
        'X-Appwrite-Key': req.headers['x-appwrite-key'] || process.env.APPWRITE_API_KEY || '',
    };
    const db = process.env.DATABASE_ID;
    const col = process.env.COLLECTION_VANESSA_KNOWLEDGE;
    if (!db || !col) throw new Error('DATABASE_ID ou COLLECTION_VANESSA_KNOWLEDGE manquant.');
    const q = (o) => `queries[]=${encodeURIComponent(JSON.stringify(o))}`;
    const out = [];
    let cursor = null;
    for (;;) {
        const parts = [q({ method: 'equal', attribute: 'active', values: [true] }), q({ method: 'equal', attribute: 'category', values: [CATEGORY] }), q({ method: 'limit', values: [100] })];
        if (cursor) parts.push(q({ method: 'cursorAfter', values: [cursor] }));
        const res = await fetch(`${endpoint}/databases/${db}/collections/${col}/documents?${parts.join('&')}`, { headers });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(`Lecture du lexique impossible (${res.status}) : ${json.message || ''}`);
        const docs = json.documents || [];
        out.push(...docs);
        if (docs.length < 100) break;
        cursor = docs[docs.length - 1].$id;
    }
    return out;
}

async function fullResync(req, log) {
    const created = await ensureCollection();
    const entries = (await readLexicon(req)).filter(isIndexable);
    for (let i = 0; i < entries.length; i += 16) {
        await qdrant('PUT', `/collections/${COLLECTION}/points?wait=true`, { points: entries.slice(i, i + 16).map(toPoint) }, 60000);
    }
    const wanted = new Set(entries.map((e) => pointId(e.$id)));
    const stale = [];
    let offset;
    for (;;) {
        const r = await qdrant('POST', `/collections/${COLLECTION}/points/scroll`, { limit: 250, with_vector: false, with_payload: false, ...(offset ? { offset } : {}) });
        for (const p of r.result.points) if (!wanted.has(p.id)) stale.push(p.id);
        offset = r.result.next_page_offset;
        if (!offset) break;
    }
    if (stale.length) await qdrant('POST', `/collections/${COLLECTION}/points/delete?wait=true`, { points: stale });
    log(`Resynchronisation ${COLLECTION}${created ? ' (collection créée)' : ''} : ${entries.length} expression(s) indexée(s), ${stale.length} retirée(s).`);
    return { success: true, mode: 'full', indexed: entries.length, removed: stale.length, created };
}

export default async ({ req, res, log, error }) => {
    const event = String(req.headers['x-appwrite-event'] || '');
    try {
        // Planning ou exécution manuelle → resynchronisation complète.
        if (!event) return res.json(await fullResync(req, log));

        // Événement sur une note : on ne s'occupe que du lexique.
        const action = event.split('.').pop(); // create | update | delete
        let note = null;
        try { note = req.bodyJson ?? JSON.parse(req.body || '{}'); } catch { /* corps illisible */ }
        if (!note?.$id || !['create', 'update', 'delete'].includes(action)) {
            log(`ℹ️ Événement ignoré : ${event}`);
            return res.json({ success: true, ignored: true });
        }
        if (note.category !== CATEGORY) {
            return res.json({ success: true, ignored: true, reason: 'pas du lexique' });
        }
        if (action === 'delete' || !isIndexable(note)) {
            await qdrant('POST', `/collections/${COLLECTION}/points/delete?wait=true`, { points: [pointId(note.$id)] });
            log(`🗑️ Expression ${note.$id} retirée (${action === 'delete' ? 'supprimée' : 'désactivée'}).`);
            return res.json({ success: true, action: 'deleted' });
        }
        await ensureCollection();
        await qdrant('PUT', `/collections/${COLLECTION}/points?wait=true`, { points: [toPoint(note)] }, 45000);
        log(`⬆️ Expression ${note.$id} indexée (${action}).`);
        return res.json({ success: true, action: 'upserted' });
    } catch (err) {
        error(`❌ Synchronisation du lexique échouée : ${err.message}`);
        return res.json({ success: false, error: err.message }, 500);
    }
};
