// functions/vanessa-api/src/qdrant.js
// Lexique de Vanessa : au lieu d'envoyer TOUT le vocabulaire à Claude à chaque message, on cherche dans Qdrant
// les expressions les plus utiles pour la question (sens + mots, fusionnés) et on y ajoute quelques expressions
// tirées au hasard pour garder le naturel et la variété de Vanessa. La personnalité, elle, est toujours envoyée en entier.
// Variables : QDRANT_URL, QDRANT_API_KEY (Secret), VANESSA_LEXIQUE_COLLECTION (défaut : vanessa_lexique).
// Toute erreur (Qdrant éteint, collection vide...) lève une exception : l'appelant renvoie alors le lexique complet, comme avant.
const DENSE_VECTOR = 'dense';
const DENSE_MODEL = 'intfloat/multilingual-e5-small';
const TEXT_FIELD = 'search_text';
const RRF_K = 60;

export const qdrantEnabled = () => Boolean(process.env.QDRANT_URL && process.env.QDRANT_API_KEY);

async function query(body, timeoutMs) {
    const url = String(process.env.QDRANT_URL).replace(/\/+$/, '');
    const collection = process.env.VANESSA_LEXIQUE_COLLECTION || 'vanessa_lexique';
    const res = await fetch(`${url}/collections/${collection}/points/query`, {
        method: 'POST',
        headers: { 'api-key': process.env.QDRANT_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`Qdrant a répondu ${res.status} : ${(await res.text()).slice(0, 200)}`);
    return (await res.json()).result.points;
}

/** Texte cherché : le dernier message de l'utilisateur ; s'il est très court, on y ajoute le précédent. */
export function searchText(messages) {
    const users = messages.filter((m) => m.role === 'user').map((m) => String(m.content));
    const last = (users[users.length - 1] || '').slice(0, 600);
    if (last.length >= 25 || users.length < 2) return last;
    return `${users[users.length - 2].slice(0, 200)} ${last}`;
}

/**
 * Renvoie les textes d'expressions à injecter : `relevant` les plus proches de la question + `random` au hasard.
 * Lève une erreur si rien n'est trouvé (collection vide) pour que l'appelant se rabatte sur le lexique complet.
 */
export async function searchLexicon(text, { relevant = 8, random = 4, timeoutMs = 3000 } = {}) {
    const q = String(text || '').trim();
    if (!q) throw new Error('Question vide.');
    const [dense, bm25, sample] = await Promise.all([
        query({ query: { text: q, model: DENSE_MODEL }, using: DENSE_VECTOR, limit: 20, with_payload: true }, timeoutMs),
        query({ query: { text: q }, using: TEXT_FIELD, limit: 20, with_payload: true }, timeoutMs),
        random > 0
            ? query({ query: { sample: 'random' }, limit: random + relevant, with_payload: true }, timeoutMs).catch(() => [])
            : Promise.resolve([]),
    ]);
    const byId = new Map();
    const add = (points) =>
        points.forEach((p, i) => {
            const e = byId.get(p.id) || { content: p.payload?.content, fused: 0 };
            e.fused += 1 / (RRF_K + i + 1);
            byId.set(p.id, e);
        });
    add(dense);
    add(bm25);
    const top = [...byId.entries()].sort((a, b) => b[1].fused - a[1].fused).slice(0, relevant);
    if (top.length === 0) throw new Error('Aucune expression dans la collection Qdrant.');
    const chosen = new Set(top.map(([id]) => id));
    const extra = sample.filter((p) => !chosen.has(p.id)).slice(0, random);
    return [...top.map(([, e]) => e.content), ...extra.map((p) => p.payload?.content)].filter(Boolean);
}
