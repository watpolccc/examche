import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validatePayload, compactRecord, syncAll, shouldWrite, liveTerms, HEARTBEAT_MS } from "./sync-data.mjs";

const record = { code: "2569-20000-1001", name: "ไทย", teacher: "ครู", room: "บช.1.1", t: "1", p: "2", submit_link: "x", date: "", status: "สอบทฤษฎี (สัปดาห์ที่ 18)" };
const jsonResponse = (body, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const workspace = terms => {
    const dir = mkdtempSync(join(tmpdir(), "examche-"));
    const manifestPath = join(dir, "terms.json");
    writeFileSync(manifestPath, JSON.stringify({ terms }));
    return { manifestPath, termsDir: join(dir, "terms") };
};
const clockAt = iso => () => new Date(iso);

test("validatePayload rejects errors and empty sources", () => {
    assert.throws(() => validatePayload({ ok: false, error: "no sheet" }), /no sheet/);
    assert.throws(() => validatePayload(null), /nothing/);
    assert.throws(() => validatePayload({ ok: true, data: [] }), /no records/);
    assert.throws(() => validatePayload({ ok: true }), /missing data/);
});

test("compactRecord keeps only displayed fields and drops empty ones", () => {
    assert.deepEqual(compactRecord(record), { code: record.code, name: "ไทย", teacher: "ครู", room: "บช.1.1", status: record.status });
});

test("only live terms with a source are synced", () => {
    const terms = [{ id: "a", live: true, sourceUrl: "u" }, { id: "b", live: false, sourceUrl: "u" }, { id: "c", live: true }];
    assert.deepEqual(liveTerms({ terms }).map(term => term.id), ["a"]);
});

test("sync writes the live term and never touches archived terms", async () => {
    const { manifestPath, termsDir } = workspace([
        { id: "2569-1", live: true, sourceUrl: "https://s" },
        { id: "2568-2", live: false, sourceUrl: "https://s" }
    ]);
    const results = await syncAll({ manifestPath, termsDir, fetchImpl: async () => jsonResponse({ ok: true, data: [record] }), clock: clockAt("2026-12-07T10:00:00Z") });
    assert.deepEqual(results, [{ id: "2569-1", written: true, records: 1 }]);
    assert.equal(JSON.parse(readFileSync(join(termsDir, "2569-1.json"), "utf8")).syncedAt, "2026-12-07T10:00:00.000Z");
    assert.equal(existsSync(join(termsDir, "2568-2.json")), false);
});

test("unchanged data is not rewritten until the heartbeat", async () => {
    const { manifestPath, termsDir } = workspace([{ id: "t", live: true, sourceUrl: "https://s" }]);
    const fetchImpl = async () => jsonResponse({ ok: true, data: [record] });
    await syncAll({ manifestPath, termsDir, fetchImpl, clock: clockAt("2026-12-07T10:00:00Z") });
    const before = readFileSync(join(termsDir, "t.json"), "utf8");
    const [again] = await syncAll({ manifestPath, termsDir, fetchImpl, clock: clockAt("2026-12-07T10:15:00Z") });
    assert.equal(again.written, false);
    assert.equal(readFileSync(join(termsDir, "t.json"), "utf8"), before);
    const previous = JSON.parse(before);
    assert.equal(shouldWrite(previous, previous, Date.parse(previous.syncedAt) + HEARTBEAT_MS), true);
});

test("a failing source keeps the previous file and reports the error", async () => {
    const { manifestPath, termsDir } = workspace([{ id: "t", live: true, sourceUrl: "https://s" }]);
    await syncAll({ manifestPath, termsDir, fetchImpl: async () => jsonResponse({ ok: true, data: [record] }), clock: clockAt("2026-12-07T10:00:00Z") });
    const before = readFileSync(join(termsDir, "t.json"), "utf8");
    const [failed] = await syncAll({ manifestPath, termsDir, fetchImpl: async () => jsonResponse({}, 500) });
    assert.match(failed.error, /HTTP 500/);
    assert.equal(readFileSync(join(termsDir, "t.json"), "utf8"), before);
});
