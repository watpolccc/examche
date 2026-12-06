export const DAY_NAMES = Object.freeze(["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์"]);
export const SLOT_START_MINUTES = 450;
export const SLOT_COUNT = 10;
export const NO_ROOM = "ไม่ระบุห้อง";
export const ALL_ROOMS = "__all__";

const SPECIAL_STATUSES = ["ประเมินในสถานประกอบการ", "ประเมินในภาคเรียน", "ไม่มีการจัดสอบ"];
const THAI_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const THAI_MONTH_SHORT = ["มค", "กพ", "มีค", "เมย", "พค", "มิย", "กค", "สค", "กย", "ตค", "พย", "ธค"];
const MONTH_NUMBERS = Object.fromEntries([
    ...THAI_MONTHS.map((name, index) => [name, index + 1]),
    ...THAI_MONTH_SHORT.map((name, index) => [name, index + 1])
]);
const THAI_DATE_PATTERN = new RegExp(`(\\d{1,2})\\s*(${[...THAI_MONTHS, ...THAI_MONTH_SHORT].join("|")})\\s*(?:พศ)?\\s*(\\d{2,4})`);
const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";

function groupBy(list, keyOf) {
    const groups = {};
    for (const item of list) (groups[keyOf(item)] ??= []).push(item);
    return groups;
}

export const asText = value => String(value ?? "").trim();

export function courseCode(record) {
    return asText(record.code).replace(/^'+/, "").replace(/^\d{4}\s*-\s*/, "").trim();
}

export const isHigherVocational = record => courseCode(record).startsWith("3");

export function specialStatus(record) {
    const value = asText(record.status).replace(/\s+/g, "");
    return SPECIAL_STATUSES.find(item => value.includes(item)) ?? "";
}

export function toArabicDigits(value) {
    return String(value ?? "").replace(/[๐-๙]/g, digit => String(THAI_DIGITS.indexOf(digit)));
}

export function minutesOf(value) {
    const match = String(value ?? "").match(/(\d{1,2})[:.](\d{2})/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function weekOf(record) {
    const source = record.week || (asText(record.status).includes("สัปดาห์") ? record.status : "");
    const match = toArabicDigits(source).match(/\d+/);
    return match ? Number(match[0]) : null;
}

export function dateObject(value, time) {
    const raw = asText(value);
    const iso = raw.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    const slash = raw.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
    const thai = raw.replace(/\./g, "").match(THAI_DATE_PATTERN);
    let year;
    let month;
    let day;
    if (iso) [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    else if (slash) [day, month, year] = [Number(slash[1]), Number(slash[2]), Number(slash[3])];
    else if (thai) [day, month, year] = [Number(thai[1]), MONTH_NUMBERS[thai[2]], Number(thai[3])];
    else return null;
    if (year < 100) year += year > 50 ? 2500 : 2000;
    if (year > 2400) year -= 543;
    const minutes = minutesOf(time);
    if (minutes === null) return null;
    return new Date(year, month - 1, day, Math.floor(minutes / 60), minutes % 60);
}

export function dayIndexOf(record) {
    const raw = asText(record.date);
    const named = ["จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์"].findIndex(name => raw.includes(name));
    if (named >= 0) return named;
    const date = dateObject(record.date, record.start);
    return date ? date.getDay() - 1 : -1;
}

export function formatFullThaiDate(value, dayName) {
    const dayPrefix = dayName ? (dayName.startsWith("วัน") ? dayName : `วัน${dayName}`) : "";
    if (!value) return dayPrefix;
    const text = asText(value);
    if (text.startsWith("วัน") && THAI_DATE_PATTERN.test(text)) return text;
    const date = dateObject(text, "08:00");
    if (date) {
        return new Intl.DateTimeFormat("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date);
    }
    if (text.startsWith("วัน")) return text;
    return dayPrefix ? `${dayPrefix}ที่ ${text}` : `วัน${text}`;
}

export function extractDatePart(fullDate) {
    if (!fullDate) return "";
    const match = fullDate.match(/\s*(?:ที่\s*)?(\d{1,2}\s+[^\s\d]+\s+\d{2,4})/);
    return match ? match[1] : fullDate.replace(/^วัน[^\s0-9]+(ที่)?\s*/, "").trim();
}

export function roomText(record) {
    if (!record.exam_room) return "ห้องสอบ —";
    return String(record.exam_room).includes("ห้อง") ? record.exam_room : `ห้องสอบ ${record.exam_room}`;
}

export function classroomOf(record) {
    return asText(record.room) || NO_ROOM;
}

export function scheduleRecords(records) {
    return records.filter(record => !isHigherVocational(record));
}

export function listClassrooms(records) {
    return [...new Set(scheduleRecords(records).map(classroomOf))].sort((a, b) => a.localeCompare(b, "th"));
}

export function isTimedExam(record) {
    return !specialStatus(record) && Boolean(record.date && record.start && record.end);
}

export function listWeeks(exams) {
    return [...new Set(exams.map(weekOf).filter(week => week !== null))].sort((a, b) => a - b);
}

export function scopeRecords(records, classroom) {
    const all = scheduleRecords(records);
    return classroom === ALL_ROOMS ? all : all.filter(record => classroomOf(record) === classroom);
}

export function findDayDate(week, dayIndex, preferred, fallback) {
    const matches = record => weekOf(record) === week && dayIndexOf(record) === dayIndex && record.date;
    return (preferred.find(matches) ?? fallback.find(matches))?.date ?? "";
}

export function layoutDay(exams, week, dayIndex, mergeSimultaneous) {
    const dayExams = exams.filter(record => weekOf(record) === week && dayIndexOf(record) === dayIndex);
    const groups = mergeSimultaneous
        ? Object.values(groupBy(dayExams, record => `${record.start}-${record.end}`))
        : dayExams.map(record => [record]);
    const items = groups
        .map(group => ({
            group,
            start: Math.max(0, Math.floor((minutesOf(group[0].start) - SLOT_START_MINUTES) / 60)),
            end: Math.min(SLOT_COUNT, Math.ceil((minutesOf(group[0].end) - SLOT_START_MINUTES) / 60))
        }))
        .filter(item => item.end > item.start)
        .sort((a, b) => a.start - b.start);
    const laneEnds = [];
    for (const item of items) {
        let lane = laneEnds.findIndex(end => end <= item.start);
        if (lane < 0) lane = laneEnds.length;
        laneEnds[lane] = item.end;
        item.lane = lane;
    }
    return { items, lanes: Math.max(1, laneEnds.length) };
}

export function sortedByStart(records) {
    return [...records].sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
}

export function groupNotesByClassroom(records) {
    return Object.entries(groupBy(records, classroomOf));
}

export function formatSlot(minutes) {
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
