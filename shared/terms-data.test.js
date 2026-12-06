import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeManifest, pickTerm, fetchTermData, isFreshSnapshot } from "./terms-data.js";

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const NOW = Date.parse("2026-12-07T12:00:00Z");
const snapshot = syncedAt => ({ termId: "t", syncedAt, records: [{ name: "x" }] });

test("manifest keeps valid terms in order and rejects an empty list", () => {
    const terms = normalizeManifest({ terms: [{ id: "2569-1", label: "1/2569", live: true }, { id: "bad id", label: "x" }, { id: "2568-2", label: "2/2568" }] });
    assert.deepEqual(terms.map(term => term.id), ["2569-1", "2568-2"]);
    assert.throws(() => normalizeManifest({ terms: [] }), /data\/terms.json/);
});

test("pickTerm falls back to the first (newest) term", () => {
    const terms = normalizeManifest({ terms: [{ id: "a", label: "A" }, { id: "b", label: "B" }] });
    assert.equal(pickTerm(terms, "b").id, "b");
    assert.equal(pickTerm(terms, "zzz").id, "a");
});

test("a fresh live snapshot is served from the mirror", async () => {
    const term = { id: "t", label: "T", live: true, sourceUrl: "https://s" };
    const result = await fetchTermData(term, { termsBaseUrl: "https://m/", now: NOW, fetchImpl: async () => json(snapshot("2026-12-07T11:00:00Z")) });
    assert.equal(result.source, "mirror");
});

test("a stale live snapshot falls back to the sheet", async () => {
    const term = { id: "t", label: "T", live: true, sourceUrl: "https://s" };
    const fetchImpl = async url => url.startsWith("https://m/") ? json(snapshot("2026-12-01T00:00:00Z")) : json({ ok: true, data: [{ name: "y" }] });
    const result = await fetchTermData(term, { termsBaseUrl: "https://m/", now: NOW, fetchImpl });
    assert.equal(result.source, "sheet");
    assert.equal(result.records[0].name, "y");
});

test("an archived snapshot is never considered stale and never hits the sheet", async () => {
    const term = { id: "t", label: "T", live: false, sourceUrl: "" };
    const old = await fetchTermData(term, { termsBaseUrl: "https://m/", now: NOW, fetchImpl: async () => json(snapshot("2020-01-01T00:00:00Z")) });
    assert.equal(old.source, "mirror");
    await assert.rejects(fetchTermData(term, { termsBaseUrl: "https://m/", now: NOW, fetchImpl: async () => json({}, 404) }), /ไม่พบข้อมูล/);
});

test("isFreshSnapshot rejects missing timestamps", () => {
    assert.equal(isFreshSnapshot({}, NOW, 1000), false);
});
