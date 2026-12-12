import { readFile, writeFile, rename, mkdir, appendFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { findClashes, formatClash } from "./clashes.mjs";

export const MAX_SOURCE_CHARS = 20_000_000;
export const HEARTBEAT_MS = 23 * 60 * 60 * 1000;
export const KEPT_FIELDS = ["code", "name", "teacher", "room", "week", "status", "date", "start", "end", "exam_room", "note"];
const VOLATILE_KEYS = ["syncedAt"];

export function validatePayload(payload) {
    if (!payload || payload.ok !== true) {
        throw new Error(`source returned ${payload?.ok === false ? "ok=false" : "nothing"}${payload?.error ? `: ${payload.error}` : ""}`);
    }
    if (!Array.isArray(payload.data)) throw new Error("source is missing data");
    if (payload.data.length === 0) throw new Error("source returned no records");
    return payload;
}

export function compactRecord(record) {
    const kept = {};
    for (const field of KEPT_FIELDS) {
        const value = record?.[field];
        if (value !== undefined && value !== null && String(value).trim() !== "") kept[field] = String(value).trim();
    }
    return kept;
}

export async function fetchSource(url, { fetchImpl = fetch, timeoutMs = 90_000 } = {}) {
    const response = await fetchImpl(url, { redirect: "follow", signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw new Error(`source answered HTTP ${response.status}`);
    const text = await response.text();
    if (text.length > MAX_SOURCE_CHARS) throw new Error(`source is too large (${text.length} chars)`);
    return validatePayload(JSON.parse(text));
}

function contentKey(snapshot) {
    return JSON.stringify(Object.entries(snapshot).filter(([key]) => !VOLATILE_KEYS.includes(key)));
}

export function shouldWrite(previous, next, nowMs) {
    if (!previous || contentKey(previous) !== contentKey(next)) return true;
    const lastSync = Date.parse(previous.syncedAt);
    return !Number.isFinite(lastSync) || nowMs - lastSync >= HEARTBEAT_MS;
}

export function liveTerms(manifest) {
    return (manifest.terms ?? []).filter(term => term.live === true && term.id && term.sourceUrl);
}

async function readJson(path) {
    try {
        return JSON.parse(await readFile(path, "utf8"));
    } catch {
        return null;
    }
}

async function writeAtomically(path, text) {
    await mkdir(dirname(path), { recursive: true });
    const temporaryPath = `${path}.tmp`;
    await writeFile(temporaryPath, text, "utf8");
    await rename(temporaryPath, path);
}

export async function syncTerm({ term, termsDir, fetchImpl = fetch, clock = () => new Date() }) {
    const payload = await fetchSource(term.sourceUrl, { fetchImpl });
    const now = clock();
    const snapshot = { termId: term.id, records: payload.data.map(compactRecord) };
    const outputPath = join(termsDir, `${term.id}.json`);
    const clashes = findClashes(snapshot.records);
    const extra = clashes.length ? { clashes } : {};
    if (!shouldWrite(await readJson(outputPath), snapshot, now.getTime())) {
        return { id: term.id, written: false, records: snapshot.records.length, ...extra };
    }
    await writeAtomically(outputPath, `${JSON.stringify({ ...snapshot, syncedAt: now.toISOString() })}\n`);
    return { id: term.id, written: true, records: snapshot.records.length, ...extra };
}

export async function syncAll({ manifestPath, termsDir, fetchImpl = fetch, clock = () => new Date() }) {
    const manifest = await readJson(manifestPath);
    if (!manifest) throw new Error(`cannot read ${manifestPath}`);
    const results = [];
    for (const term of liveTerms(manifest)) {
        try {
            results.push(await syncTerm({ term, termsDir, fetchImpl, clock }));
        } catch (error) {
            results.push({ id: term.id, error: error.message });
        }
    }
    return results;
}

async function main() {
    const manifestPath = process.env.EXAM_MANIFEST ?? "data/terms.json";
    const termsDir = process.env.EXAM_TERMS_DIR ?? "data/terms";
    const results = await syncAll({ manifestPath, termsDir });
    for (const result of results) {
        console.log(result.error
            ? `failed ${result.id}, keeping previous data: ${result.error}`
            : `${result.written ? "updated" : "unchanged"} ${result.id} records=${result.records}`);
    }
    const report = clashReport(results);
    if (report) {
        console.log(report);
        if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
    }
    if (results.some(result => result.error)) process.exitCode = 1;
}

export function clashReport(results) {
    const lines = [];
    for (const result of results) {
        if (!result.clashes?.length) continue;
        lines.push(`### ${result.id}: ${result.clashes.length} room clash(es) / ห้องสอบหรือห้องเรียนชนกัน ${result.clashes.length} รายการ`);
        for (const clash of result.clashes) lines.push(`- ${formatClash(clash)}`);
    }
    return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(error => {
        console.error(`sync failed: ${error.message}`);
        process.exitCode = 1;
    });
}
