import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const read = path => readFileSync(join(ROOT, path), "utf8");

test("every cache-busting version in index.html is the same", () => {
    const versions = new Set([...read("index.html").matchAll(/\?v=([\w]+)/g)].map(match => match[1]));
    assert.equal(versions.size, 1, `found ${[...versions].join(", ")}`);
});

test("files referenced by index.html exist", () => {
    const refs = [...read("index.html").matchAll(/(?:src|href)="((?:shared|exam|assets)\/[^"?]+)/g)].map(match => match[1]);
    assert.ok(refs.length >= 4);
    for (const ref of refs) assert.ok(existsSync(join(ROOT, ref)), ref);
});

test("feature css uses only theme tokens for colour and font", () => {
    const css = read("exam/exam.css");
    assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/);
    assert.doesNotMatch(css, /font-family:(?!\s*var\(--font-)/);
    assert.doesNotMatch(css, /rgba?\(/);
});

test("html has no inline event handlers", () => {
    assert.doesNotMatch(read("index.html"), /\son[a-z]+=/i);
});

test("features do not import across process or feature boundaries", () => {
    const imports = [...read("exam/exam.js").matchAll(/from "([^"]+)"/g)].map(match => match[1]);
    for (const path of imports) assert.match(path, /^(\.\.\/shared\/|\.\/)/);
});

test("manifest lists exactly one snapshot per term and all snapshots exist", () => {
    const { terms } = JSON.parse(read("data/terms.json"));
    const ids = terms.map(term => term.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.ok(existsSync(join(ROOT, "data", "terms", `${id}.json`)), id);
    assert.deepEqual(readdirSync(join(ROOT, "data", "terms")).map(name => name.replace(".json", "")).sort(), [...ids].sort());
});

test("at most one term is live per source URL", () => {
    const { terms } = JSON.parse(read("data/terms.json"));
    const live = terms.filter(term => term.live).map(term => term.sourceUrl);
    assert.equal(new Set(live).size, live.length);
});

test("every live term has a source URL and only one term is live", () => {
    const { terms } = JSON.parse(read("data/terms.json"));
    const live = terms.filter(term => term.live);
    assert.equal(live.length, 1, "exactly one term should be live");
    for (const term of live) assert.match(term.sourceUrl ?? "", /^https:\/\//, `${term.id} needs a sourceUrl`);
});

test("no two terms share a source URL, so a copied entry cannot overwrite an old term", () => {
    const { terms } = JSON.parse(read("data/terms.json"));
    const urls = terms.map(term => term.sourceUrl).filter(Boolean);
    assert.equal(new Set(urls).size, urls.length);
});

test("term ids are safe file names", () => {
    const { terms } = JSON.parse(read("data/terms.json"));
    for (const term of terms) assert.match(term.id, /^[\w-]+$/);
});
