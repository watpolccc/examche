import { test } from "node:test";
import assert from "node:assert/strict";
import {
    courseCode, weekOf, dayIndexOf, dateObject, specialStatus, isTimedExam, listWeeks, listClassrooms,
    layoutDay, extractDatePart, formatFullThaiDate, roomText, ALL_ROOMS, scopeRecords
} from "./schedule.js";

const exam = (extra = {}) => ({ code: "2569-20000-1001", name: "ไทย", room: "บช.1.1", status: "สอบทฤษฎี (สัปดาห์ที่ 18)", date: "วันจันทร์ที่ 14 กันยายน 2569", start: "8.30 น.", end: "10.30 น.", ...extra });

test("course code drops the quote and year prefix", () => {
    assert.equal(courseCode({ code: "'2569-20000-1001" }), "20000-1001");
});

test("week is read from week field or status, Thai digits included", () => {
    assert.equal(weekOf(exam()), 18);
    assert.equal(weekOf({ week: "๑๗" }), 17);
    assert.equal(weekOf({ status: "ไม่มีการจัดสอบ" }), null);
});

test("day index comes from the Thai day name", () => {
    assert.equal(dayIndexOf(exam()), 0);
    assert.equal(dayIndexOf({ date: "วันศุกร์ที่ 18 กันยายน 2569" }), 4);
});

test("Thai Buddhist dates convert to Gregorian", () => {
    const date = dateObject("วันจันทร์ที่ 14 กันยายน 2569", "8.30 น.");
    assert.deepEqual([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()], [2026, 8, 14, 8, 30]);
});

test("special statuses are not timed exams", () => {
    const special = exam({ status: "ประเมินในสถานประกอบการ" });
    assert.equal(specialStatus(special), "ประเมินในสถานประกอบการ");
    assert.equal(isTimedExam(special), false);
    assert.equal(isTimedExam(exam()), true);
    assert.equal(isTimedExam(exam({ date: "" })), false);
});

test("weeks are discovered from the data, not fixed", () => {
    assert.deepEqual(listWeeks([exam({ status: "สอบทฤษฎี (สัปดาห์ที่ 3)" }), exam({ status: "สอบปฏิบัติ (สัปดาห์ที่ 2)" })]), [2, 3]);
});

test("higher vocational courses are excluded from classrooms", () => {
    const records = [exam({ room: "บช.1.1" }), exam({ code: "2569-30000-2005", room: "บช.3.1" })];
    assert.deepEqual(listClassrooms(records), ["บช.1.1"]);
    assert.equal(scopeRecords(records, ALL_ROOMS).length, 1);
});

test("overlapping exams get separate lanes and simultaneous ones merge in all-rooms view", () => {
    const a = exam({ start: "8.30 น.", end: "10.30 น." });
    const b = exam({ start: "9.30 น.", end: "11.30 น." });
    const lanes = layoutDay([a, b], 18, 0, false);
    assert.equal(lanes.lanes, 2);
    assert.deepEqual(lanes.items.map(item => item.lane), [0, 1]);
    const merged = layoutDay([a, exam({ room: "ตล.1.1" })], 18, 0, true);
    assert.equal(merged.items.length, 1);
    assert.equal(merged.items[0].group.length, 2);
});

test("date helpers and room text", () => {
    assert.equal(extractDatePart("วันจันทร์ที่ 14 กันยายน 2569"), "14 กันยายน 2569");
    assert.equal(formatFullThaiDate("", "จันทร์"), "วันจันทร์");
    assert.equal(formatFullThaiDate("วันจันทร์ที่ 14 กันยายน 2569", "จันทร์"), "วันจันทร์ที่ 14 กันยายน 2569");
    assert.equal(roomText({ exam_room: "643" }), "ห้องสอบ 643");
    assert.equal(roomText({}), "ห้องสอบ —");
});
