export const SITE_CONFIG = Object.freeze({
    manifestUrl: new URL("../data/terms.json", import.meta.url).href,
    termsBaseUrl: new URL("../data/terms/", import.meta.url).href,
    mirrorTimeoutMs: 4000,
    requestTimeoutMs: 20000,
    liveMirrorMaxAgeMs: 26 * 60 * 60 * 1000,
    emblemImage: "assets/img/college-emblem.png"
});

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value) {
    return String(value ?? "").trim().replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);
}

export function normalizeManifest(raw) {
    const terms = Array.isArray(raw?.terms) ? raw.terms : [];
    const valid = terms
        .filter(term => term && typeof term.id === "string" && /^[\w-]+$/.test(term.id) && term.label)
        .map(term => ({ id: term.id, label: String(term.label), live: term.live === true, sourceUrl: String(term.sourceUrl ?? "") }));
    if (!valid.length) throw new Error("ยังไม่มีรายการภาคเรียนใน data/terms.json");
    return valid;
}

export function pickTerm(terms, requestedId) {
    return terms.find(term => term.id === requestedId) ?? terms[0];
}

export function isFreshSnapshot(snapshot, now, maxAgeMs) {
    const syncedAt = Date.parse(snapshot?.syncedAt);
    return Number.isFinite(syncedAt) && now - syncedAt <= maxAgeMs;
}

async function fetchJson(url, timeoutMs, fetchImpl) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetchImpl(url, { signal: controller.signal, redirect: "follow" });
        if (!response.ok) throw new Error(`ระบบข้อมูลตอบกลับด้วยรหัส ${response.status}`);
        return await response.json();
    } catch (error) {
        if (error.name === "AbortError") throw new Error("ระบบข้อมูลตอบช้าเกินไป ลองโหลดหน้าใหม่อีกครั้ง");
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
}

export async function fetchManifest({ manifestUrl = SITE_CONFIG.manifestUrl, fetchImpl = fetch } = {}) {
    return normalizeManifest(await fetchJson(manifestUrl, SITE_CONFIG.mirrorTimeoutMs, fetchImpl));
}

async function fetchSnapshot(term, { termsBaseUrl, fetchImpl, now }) {
    const snapshot = await fetchJson(`${termsBaseUrl}${encodeURIComponent(term.id)}.json`, SITE_CONFIG.mirrorTimeoutMs, fetchImpl);
    if (!Array.isArray(snapshot?.records)) throw new Error("snapshot is invalid");
    if (term.live && !isFreshSnapshot(snapshot, now, SITE_CONFIG.liveMirrorMaxAgeMs)) throw new Error("snapshot is stale");
    return { records: snapshot.records, syncedAt: snapshot.syncedAt ?? "", source: "mirror" };
}

async function fetchFromSheet(term, { fetchImpl }) {
    const payload = await fetchJson(term.sourceUrl, SITE_CONFIG.requestTimeoutMs, fetchImpl);
    if (!payload?.ok) throw new Error(payload?.error || "API ไม่พร้อมใช้งาน");
    return { records: Array.isArray(payload.data) ? payload.data : [], syncedAt: new Date().toISOString(), source: "sheet" };
}

export async function fetchTermData(term, {
    termsBaseUrl = SITE_CONFIG.termsBaseUrl,
    fetchImpl = fetch,
    now = Date.now()
} = {}) {
    const options = { termsBaseUrl, fetchImpl, now };
    try {
        return await fetchSnapshot(term, options);
    } catch (mirrorError) {
        if (!term.live || !term.sourceUrl) throw new Error(`ไม่พบข้อมูลของ${term.label}`);
        return fetchFromSheet(term, options);
    }
}
