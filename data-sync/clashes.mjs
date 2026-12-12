import { asText, classroomOf, courseCode, dateObject, isTimedExam, minutesOf, NO_ROOM } from "../exam/schedule.js";

// Two exams clash when they are on the same date, their times overlap and they share an exam room
// (or a classroom). Same subject + same teacher is a combined exam and is allowed.

function describe(record) {
    return {
        code: courseCode(record),
        name: asText(record.name),
        teacher: asText(record.teacher),
        room: asText(record.room),
        examRoom: asText(record.exam_room),
        date: asText(record.date),
        start: asText(record.start),
        end: asText(record.end)
    };
}

function toSlot(record) {
    const begin = dateObject(record.date, record.start);
    const finish = minutesOf(record.end);
    if (!begin || finish === null) return null;
    const startMinutes = begin.getHours() * 60 + begin.getMinutes();
    if (finish <= startMinutes) return null;
    const day = `${begin.getFullYear()}-${begin.getMonth() + 1}-${begin.getDate()}`;
    return { day, start: startMinutes, end: finish };
}

export function isCombinedExam(a, b) {
    return courseCode(a) !== "" && courseCode(a) === courseCode(b) && asText(a.teacher) === asText(b.teacher);
}

export function findClashes(records) {
    const entries = records
        .filter(isTimedExam)
        .map(record => ({ record, slot: toSlot(record) }))
        .filter(entry => entry.slot);
    const clashes = [];
    const seen = new Set();
    const resources = [
        { type: "exam_room", keyOf: record => asText(record.exam_room) },
        { type: "classroom", keyOf: record => (classroomOf(record) === NO_ROOM ? "" : classroomOf(record)) }
    ];
    for (const { type, keyOf } of resources) {
        const groups = new Map();
        for (const entry of entries) {
            const key = keyOf(entry.record);
            if (!key) continue;
            const groupKey = `${entry.slot.day}|${key}`;
            if (!groups.has(groupKey)) groups.set(groupKey, []);
            groups.get(groupKey).push(entry);
        }
        for (const group of groups.values()) {
            for (let i = 0; i < group.length; i++) {
                for (let j = i + 1; j < group.length; j++) {
                    const a = group[i];
                    const b = group[j];
                    if (!(a.slot.start < b.slot.end && b.slot.start < a.slot.end)) continue;
                    if (isCombinedExam(a.record, b.record)) continue;
                    const clash = { type, key: keyOf(a.record), a: describe(a.record), b: describe(b.record) };
                    const signature = JSON.stringify([type, clash.key, ...[clash.a, clash.b].map(item => JSON.stringify(item)).sort()]);
                    if (seen.has(signature)) continue;
                    seen.add(signature);
                    clashes.push(clash);
                }
            }
        }
    }
    return clashes;
}

export function formatClash(clash) {
    const label = clash.type === "exam_room" ? `ห้องสอบ ${clash.key} / exam room ${clash.key}` : `ห้องเรียน ${clash.key} / classroom ${clash.key}`;
    const side = item => `${item.code} ${item.name} (${item.teacher || "-"}, ${item.start}-${item.end})`;
    return `${label}, ${clash.a.date}: ${side(clash.a)} ชนกับ / clashes with ${side(clash.b)}`;
}
