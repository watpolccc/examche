import { mountSiteChrome } from "../shared/site-chrome.js";
import { escapeHtml, fetchManifest, fetchTermData, pickTerm } from "../shared/terms-data.js";
import { emptyStateHtml, renderIcons } from "../shared/visuals.js";
import {
    ALL_ROOMS, DAY_NAMES, SLOT_COUNT, SLOT_START_MINUTES,
    classroomOf, courseCode, extractDatePart, findDayDate, formatFullThaiDate, formatSlot,
    groupNotesByClassroom, isTimedExam, layoutDay, listClassrooms, listWeeks, roomText,
    scopeRecords, scheduleRecords, sortedByStart, specialStatus, weekOf, dayIndexOf
} from "./schedule.js";

const REFRESH_MS = 5 * 60 * 1000;
const $ = selector => document.querySelector(selector);

const state = { terms: [], term: null, records: [], syncedAt: "", classroom: "", details: [], loading: false };

function readUrl() {
    const params = new URLSearchParams(location.search);
    return { term: params.get("term") ?? "", room: params.get("room") ?? "" };
}

function writeUrl() {
    const params = new URLSearchParams();
    if (state.term) params.set("term", state.term.id);
    if (state.classroom) params.set("room", state.classroom);
    history.replaceState(null, "", `${location.pathname}${params.size ? `?${params}` : ""}`);
}

function setStatus(kind, message) {
    const box = $("[data-load-status]");
    box.hidden = !message;
    box.className = `notice notice--${kind} load-status`;
    box.textContent = message;
}

function formatSyncedAt(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function renderTermOptions() {
    $("#term-select").innerHTML = state.terms
        .map(term => `<option value="${escapeHtml(term.id)}">${escapeHtml(term.label)}${term.live ? " (ปัจจุบัน)" : ""}</option>`)
        .join("");
    $("#term-select").value = state.term.id;
}

function renderClassroomOptions() {
    const rooms = listClassrooms(state.records);
    if (state.classroom !== ALL_ROOMS && !rooms.includes(state.classroom)) state.classroom = "";
    $("#room-select").innerHTML = `<option value="">- เลือกห้องเรียน -</option>${rooms
        .map(room => `<option value="${escapeHtml(room)}">${escapeHtml(room)}</option>`)
        .join("")}<option value="${ALL_ROOMS}">ทุกห้องเรียน</option>`;
    $("#room-select").value = state.classroom;
    return rooms;
}

function examButton(item, week, dayIndex, fullDate) {
    const id = state.details.push({ items: item.group, week, day: DAY_NAMES[dayIndex], fullDate }) - 1;
    const stacked = item.group.length > 1;
    const base = item.group[0];
    return `<button type="button" class="exam${stacked ? " exam--stack" : ""}" data-detail="${id}" style="--start:${item.start};--span:${item.end - item.start};--lane:${item.lane}">
        <b>${stacked ? `${item.group.length} รายวิชา` : escapeHtml(roomText(base))}</b>
        <span>${stacked ? "สอบพร้อมกัน" : escapeHtml(base.name)}</span>
        <small>${stacked ? "แตะเพื่อดูทั้งหมด" : escapeHtml(base.teacher)}</small>
    </button>`;
}

function timelineHtml(exams, week, dayIndex, fullDate, isAll) {
    const { items, lanes } = layoutDay(exams, week, dayIndex, isAll);
    return `<div class="timeline" style="--lanes:${lanes}">${items.map(item => examButton(item, week, dayIndex, fullDate)).join("")}</div>`;
}

function mobileDaysHtml(exams, week, dateOf) {
    return DAY_NAMES.map((day, dayIndex) => {
        const items = sortedByStart(exams.filter(record => weekOf(record) === week && dayIndexOf(record) === dayIndex));
        if (!items.length) return "";
        const fullDate = dateOf(week, dayIndex);
        return `<div class="mobile-day"><h3>${escapeHtml(fullDate)}</h3>${items.map(record => {
            const id = state.details.push({ items: [record], week, day, fullDate }) - 1;
            return `<button type="button" class="mobile-exam" data-detail="${id}">
                <div class="mobile-exam__time">${escapeHtml(record.start)}<span>${escapeHtml(record.end)}</span></div>
                <div><small>${escapeHtml(roomText(record))}</small><b>${escapeHtml(record.name)}</b><p>${escapeHtml(record.teacher)}</p></div>
            </button>`;
        }).join("")}</div>`;
    }).join("");
}

function weekHtml(week, exams, dateOf, isAll) {
    const slots = Array.from({ length: SLOT_COUNT }, (_, index) => SLOT_START_MINUTES + index * 60);
    const count = exams.filter(record => weekOf(record) === week).length;
    const rows = DAY_NAMES.map((day, dayIndex) => {
        const fullDate = dateOf(week, dayIndex);
        const datePart = extractDatePart(fullDate);
        return `<div class="day-row">
            <div class="day-name" title="${escapeHtml(fullDate)}"><b>วัน${day}</b>${datePart ? `<small>${escapeHtml(datePart)}</small>` : ""}</div>
            ${timelineHtml(exams, week, dayIndex, fullDate, isAll)}
        </div>`;
    }).join("");
    return `<section class="week surface">
        <div class="week__head"><div><small>FINAL EXAM</small><h2>สัปดาห์ที่ ${week}</h2></div><span class="badge badge--gold">${count} รายการ</span></div>
        <div class="desktop-grid">
            <div class="time-head"><b>วัน / เวลา</b>${slots.map(slot => `<span>${formatSlot(slot)}<small>${formatSlot(slot + 60)}</small></span>`).join("")}</div>
            ${rows}
        </div>
        <div class="mobile-list">${mobileDaysHtml(exams, week, dateOf) || "<p>ไม่มีรายการสอบ</p>"}</div>
    </section>`;
}

function notesHtml(notes) {
    if (!notes.length) return "";
    return `<section class="notes"><h2>หมายเหตุรายห้อง</h2>${groupNotesByClassroom(notes).map(([room, list]) => `
        <div class="room-note"><b>${escapeHtml(room)}</b><ul>${list.map(record => `
            <li><span>${escapeHtml(courseCode(record))} ${escapeHtml(record.name)}</span><em>${escapeHtml(specialStatus(record))}</em></li>`).join("")}
        </ul></div>`).join("")}</section>`;
}

function renderSummary(exams, notes, roomCount) {
    $("#summary").innerHTML = `
        <span class="stat"><b>${exams.length}</b> รายการสอบ</span>
        <span class="stat"><b>${notes.length}</b> รายการหมายเหตุ</span>
        <span class="stat"><b>${roomCount}</b> ห้องเรียน</span>`;
}

function showEmpty(message) {
    $("#empty").innerHTML = emptyStateHtml(message);
    $("#empty").hidden = false;
}

function render() {
    state.details = [];
    const rooms = renderClassroomOptions();
    $("#updated-at").textContent = state.syncedAt ? `ข้อมูลอัปเดตล่าสุด ${formatSyncedAt(state.syncedAt)}` : "";
    writeUrl();

    if (!state.classroom) {
        $("#summary").innerHTML = "";
        $("#schedules").innerHTML = "";
        showEmpty(state.records.length ? "กรุณาเลือกห้องเรียนจากเมนูด้านบนเพื่อดูตารางสอบ" : `ยังไม่มีข้อมูลตารางสอบของ${state.term.label}`);
        return;
    }

    const isAll = state.classroom === ALL_ROOMS;
    const scoped = scopeRecords(state.records, state.classroom);
    const exams = scoped.filter(isTimedExam);
    const notes = scoped.filter(specialStatus);
    const allExams = scheduleRecords(state.records).filter(isTimedExam);
    const dateOf = (week, dayIndex) => formatFullThaiDate(findDayDate(week, dayIndex, exams, allExams), DAY_NAMES[dayIndex]);

    $("#schedules").innerHTML = listWeeks(exams).map(week => weekHtml(week, exams, dateOf, isAll)).join("") + notesHtml(notes);
    renderSummary(exams, notes, isAll ? rooms.length : 1);
    $("#empty").hidden = exams.length > 0 || notes.length > 0;
    if (!$("#empty").hidden) showEmpty("ห้องเรียนนี้ยังไม่มีรายการสอบ");
}

function openDetails(entry) {
    const first = entry.items[0];
    $("#detail-title").textContent = `${entry.fullDate || `วัน${entry.day}`} (สัปดาห์ที่ ${entry.week}) · ${first.start}–${first.end}`;
    $("#detail-list").innerHTML = entry.items.map(record => `
        <article class="detail">
            <span class="detail__code">${escapeHtml(courseCode(record))}</span>
            <h3>${escapeHtml(record.name)}</h3>
            <p>ครูผู้สอน: ${escapeHtml(record.teacher)}</p>
            <small>ห้องเรียน ${escapeHtml(classroomOf(record))} · ${escapeHtml(roomText(record))}</small>
            <small>วันสอบ ${escapeHtml(record.date)} · ${escapeHtml(record.start)}–${escapeHtml(record.end)}</small>
            ${record.note ? `<p>หมายเหตุ: ${escapeHtml(record.note)}</p>` : ""}
        </article>`).join("");
    $("#detail-dialog").showModal();
}

async function loadTerm(term, { silent = false } = {}) {
    if (state.loading) return;
    state.loading = true;
    if (!silent) setStatus("info", `กำลังโหลดตารางสอบ ${term.label}…`);
    try {
        const data = await fetchTermData(term);
        state.term = term;
        state.records = data.records;
        state.syncedAt = data.syncedAt;
        renderTermOptions();
        render();
        setStatus("info", "");
    } catch (error) {
        console.error(error);
        if (!silent) setStatus("error", error.message);
    } finally {
        state.loading = false;
    }
}

function bindEvents() {
    $("#term-select").addEventListener("change", event => {
        state.classroom = "";
        loadTerm(pickTerm(state.terms, event.target.value));
    });
    $("#room-select").addEventListener("change", event => {
        state.classroom = event.target.value;
        render();
    });
    $("#close-detail").addEventListener("click", () => $("#detail-dialog").close());
    $("#detail-dialog").addEventListener("click", event => {
        if (event.target === event.currentTarget) event.currentTarget.close();
    });
    $("#schedules").addEventListener("click", event => {
        const button = event.target.closest("[data-detail]");
        if (button) openDetails(state.details[Number(button.dataset.detail)]);
    });
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && state.term?.live) loadTerm(state.term, { silent: true });
    });
    setInterval(() => {
        if (state.term?.live) loadTerm(state.term, { silent: true });
    }, REFRESH_MS);
}

async function start() {
    mountSiteChrome({ root: "./" });
    bindEvents();
    try {
        state.terms = await fetchManifest();
    } catch (error) {
        console.error(error);
        setStatus("error", error.message);
        return;
    }
    const requested = readUrl();
    state.classroom = requested.room;
    await loadTerm(pickTerm(state.terms, requested.term));
    renderIcons(document);
}

start();
