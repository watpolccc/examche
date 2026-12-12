import { test } from "node:test";
import assert from "node:assert/strict";
import { findClashes, isCombinedExam, formatClash } from "./clashes.mjs";
import { clashReport } from "./sync-data.mjs";

const exam = (over = {}) => ({
    code: "2569-20000-1001", name: "ไทย", teacher: "ครู ก", room: "บช.1.1", status: "สอบทฤษฎี (สัปดาห์ที่ 18)",
    date: "วันจันทร์ที่ 14 กันยายน 2569", start: "9.00 น.", end: "11.00 น.", exam_room: "131", ...over
});

test("different subject in the same exam room at the same time is a clash", () => {
    const clashes = findClashes([exam(), exam({ code: "2569-20000-1002", name: "อังกฤษ", room: "บช.1.2" })]);
    assert.equal(clashes.length, 1);
    assert.equal(clashes[0].type, "exam_room");
    assert.match(formatClash(clashes[0]), /131/);
});

test("partially overlapping times are a clash, back-to-back times are not", () => {
    const other = { code: "2569-20000-1002", teacher: "ครู ข", room: "บช.1.2" };
    assert.equal(findClashes([exam(), exam({ ...other, start: "10.00 น.", end: "12.00 น." })]).length, 1);
    assert.equal(findClashes([exam(), exam({ ...other, start: "11.00 น.", end: "13.00 น." })]).length, 0);
});

test("same subject and same teacher in the same room is a combined exam, not a clash", () => {
    const clashes = findClashes([exam(), exam({ room: "บช.1.2" })]);
    assert.equal(clashes.length, 0);
    assert.equal(isCombinedExam(exam(), exam({ room: "บช.1.2" })), true);
});

test("same subject but a different teacher is a clash", () => {
    assert.equal(findClashes([exam(), exam({ teacher: "ครู ข", room: "บช.1.2" })]).length, 1);
});

test("a different date or a different exam room is not a clash", () => {
    const other = { code: "2569-20000-1002", teacher: "ครู ข", room: "บช.1.2" };
    assert.equal(findClashes([exam(), exam({ ...other, date: "วันอังคารที่ 15 กันยายน 2569" })]).length, 0);
    assert.equal(findClashes([exam(), exam({ ...other, exam_room: "132" })]).length, 0);
});

test("one classroom with two overlapping exams in different rooms is a clash", () => {
    const clashes = findClashes([exam(), exam({ code: "2569-20000-1002", teacher: "ครู ข", exam_room: "132" })]);
    assert.deepEqual(clashes.map(clash => clash.type), ["classroom"]);
});

test("rows without a date, time or exam room, and special statuses, are skipped", () => {
    const other = { code: "2569-20000-1002", teacher: "ครู ข", room: "บช.1.2" };
    assert.equal(findClashes([exam(), exam({ ...other, date: "" })]).length, 0);
    assert.equal(findClashes([exam(), exam({ ...other, end: "" })]).length, 0);
    assert.equal(findClashes([exam(), exam({ ...other, exam_room: "" })]).length, 0);
    assert.equal(findClashes([exam(), exam({ ...other, status: "ไม่มีการจัดสอบ" })]).length, 0);
});

test("the same clash is reported once and the report is readable", () => {
    const rows = [exam(), exam({ code: "2569-20000-1002", teacher: "ครู ข", room: "บช.1.2" }), exam({ code: "2569-20000-1002", teacher: "ครู ข", room: "บช.1.2" })];
    const clashes = findClashes(rows);
    assert.equal(clashes.length, 1);
    assert.match(clashReport([{ id: "2569-2", clashes }]), /2569-2: 1 room clash/);
    assert.equal(clashReport([{ id: "2569-2" }]), "");
});
