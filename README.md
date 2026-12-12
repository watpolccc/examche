# ตารางสอบปลายภาค

เว็บไซต์ตารางสอบปลายภาค วิทยาลัยพณิชยการเชตุพน (งานวัดผลและประเมินผล)
https://watpolccc.github.io/examche/

หน้าตาและโครงสร้างใช้แนวทางเดียวกับ https://watpolccc.github.io/evaluation-web/

## โครงสร้าง

| โฟลเดอร์ | หน้าที่ |
|---|---|
| `index.html` + `exam/` | หน้าตารางสอบ (`schedule.js` ตรรกะล้วน, `exam.js` หน้าจอ, `exam.css`) |
| `shared/theme.css` | design tokens และคอมโพเนนต์กลาง (เหมือนเว็บงานวัดผล) |
| `shared/*.js` | header/footer, โหลดข้อมูลภาคเรียน, ไอคอน |
| `data/terms.json` | รายการภาคเรียนทั้งหมด (ใหม่สุดอยู่บนสุด) |
| `data/terms/<id>.json` | ข้อมูลของแต่ละภาคเรียน เก็บถาวร ไม่ถูกลบเมื่อขึ้นเทอมใหม่ |
| `data-sync/` + `.github/workflows/` | GitHub Actions ดึงข้อมูลจาก Apps Script ทุก 15 นาที |

## การโหลดข้อมูล

หน้าเว็บโหลด `data/terms/<id>.json` จาก GitHub Pages ก่อน (เร็วกว่า Apps Script มาก)
ถ้าเป็นภาคเรียนปัจจุบัน (`live: true`) และไฟล์เก่าเกิน 26 ชั่วโมง จะกลับไปโหลดจาก Apps Script เอง
ภาคเรียนที่จบแล้วอ่านจากไฟล์ในโฟลเดอร์ `data/terms/` เท่านั้น

Actions ซิงก์เฉพาะภาคเรียนที่ `live: true` ภาคเรียนเก่าจึงไม่ถูกเขียนทับ

## คู่มือเปลี่ยนภาคเรียน / Term switch guide

### ภาษาไทย

ภาคเรียนใหม่ใช้ Google Sheet ใหม่ และ Apps Script ลิงก์ `/exec` ใหม่ ลำดับต่อไปนี้สำคัญ เพราะ Actions จะซิงก์ทุกเทอมที่ `"live": true` ทุก 15 นาที ถ้าลืมปิดเทอมเก่า ไฟล์ของเทอมเก่าอาจถูกเขียนทับ

1. **ตรวจเทอมเก่า** เปิดเว็บเลือกเทอมเดิม ดูว่าข้อมูลครบแล้ว (ไฟล์อยู่ที่ `data/terms/<id>.json`)
2. **ปิดเทอมเก่าใน `data/terms.json`** (แก้บน GitHub ผ่านปุ่มดินสอ แล้ว Commit changes) เปลี่ยน `"live": true` ของเทอมเก่าเป็น `"live": false`
3. **เตรียม Google Sheet ใหม่และ Apps Script**
   - คอลัมน์ต้องเหมือนเดิม: `code, name, teacher, room, week, status, date, start, end, exam_room, note`
   - Deploy เป็น Web app ให้ทุกคนเข้าถึงได้ แล้วคัดลอกลิงก์ที่ลงท้ายด้วย `/exec`
   - เปิดลิงก์ในเบราว์เซอร์ ต้องเห็น `"ok": true` และมี `data` อย่างน้อย 1 แถว (ถ้าไม่มีข้อมูลเลย ระบบจะไม่สร้างไฟล์)
4. **เพิ่มเทอมใหม่ไว้บนสุดของ `data/terms.json`** พร้อมลิงก์ใหม่ใน `sourceUrl` (ตัวอย่างด้านล่าง) แล้ว Commit `id` ใช้ได้เฉพาะตัวอักษร ตัวเลข `-` และ `_`
5. **สั่งซิงก์ครั้งแรก** แท็บ Actions > Sync exam schedule from Google Sheet > Run workflow ในล็อกต้องเห็น `updated 2569-2 records=N`
6. **ตรวจหน้าเว็บ** ดูว่าเทอมใหม่ขึ้นเป็น "(ปัจจุบัน)" และเลือกห้องแล้วตารางแสดงครบ เทอมเก่ายังแสดงข้อมูลเดิม

```json
{
  "terms": [
    {
      "id": "2569-2",
      "label": "ภาคเรียนที่ 2/2569",
      "live": true,
      "sourceUrl": "https://script.google.com/.../exec"
    },
    {
      "id": "2569-1",
      "label": "ภาคเรียนที่ 1/2569",
      "live": false,
      "sourceUrl": "https://script.google.com/.../exec"
    }
  ]
}
```

**หมายเหตุ**
- ต้องทำข้อ 2 ก่อนเปลี่ยนหรือเปิดใช้ Sheet ใหม่เสมอ
- ต้องเปิด Settings > Actions > General > Workflow permissions > Read and write permissions
- ปิด `live` ของเทอมเก่า แต่ **ห้ามลบไฟล์** `data/terms/<id>.json` ของเทอมเก่า
- รายการที่รหัสวิชาขึ้นต้นด้วย `3` จะไม่แสดงในตาราง (ตั้งใจไว้)
- รายการที่ไม่มีวัน เวลา จะไม่อยู่ในตาราง แต่ไปอยู่ในหมายเหตุรายห้อง (กรณีสถานะพิเศษ) หรือไม่แสดง

| อาการ | สาเหตุที่พบบ่อย |
|---|---|
| ไม่มีไฟล์ `data/terms/<id>.json` ใหม่ | ยังไม่ได้ Run workflow, Sheet ไม่มีข้อมูล, หรือ Workflow permissions เป็น read only |
| Actions ขึ้น `failed ... keeping previous data` | ลิงก์ `/exec` ผิด, ไม่ได้ตั้งให้ทุกคนเข้าถึงได้ หรือ `"ok"` ไม่เป็น true |
| หน้าเว็บบอก "ไม่พบข้อมูล" | `id` ใน `terms.json` ไม่ตรงชื่อไฟล์ หรือ GitHub Pages ยังไม่อัปเดต (รอสักครู่) |
| เทอมเก่าข้อมูลเปลี่ยน | ลืมตั้ง `"live": false` หรือใช้ลิงก์ `/exec` เดิมซ้ำ (เทสต์จะเตือน) |

**ผู้ที่เกี่ยวข้อง** (กรอกเอง): เจ้าของรีโป GitHub: ____ / เจ้าของ Google Sheet: ____ / บัญชีที่ Deploy Apps Script: ____

### English

The new term uses a new Google Sheet and a new Apps Script `/exec` link. The order matters: Actions syncs every term marked `"live": true` every 15 minutes, so an old term left live can be overwritten.

1. **Check the old term.** Open the site on the old term and confirm the data is complete (the file is `data/terms/<id>.json`).
2. **Close the old term in `data/terms.json`** (edit on GitHub with the pencil button, then Commit changes): change the old term's `"live": true` to `"live": false`.
3. **Prepare the new Google Sheet and Apps Script.**
   - Keep the same columns: `code, name, teacher, room, week, status, date, start, end, exam_room, note`.
   - Deploy as a Web app that anyone can access, then copy the link ending in `/exec`.
   - Open the link in a browser. You must see `"ok": true` and at least one row in `data` (with no rows at all, no file is created).
4. **Add the new term at the top of `data/terms.json`** with the new link in `sourceUrl` (see the example above) and commit. `id` may only contain letters, digits, `-` and `_`.
5. **Run the first sync.** Actions tab > Sync exam schedule from Google Sheet > Run workflow. The log should say `updated 2569-2 records=N`.
6. **Check the site.** The new term should show "(ปัจจุบัน)", rooms should list and the timetable should show; the old term should still show its old data.

**Notes**
- Always do step 2 before the new Sheet starts receiving real answers.
- Settings > Actions > General > Workflow permissions must be Read and write permissions.
- Set the old term's `live` to false but **never delete** its `data/terms/<id>.json`.
- Rows whose course code starts with `3` are hidden from the timetable on purpose.

| Symptom | Usual cause |
|---|---|
| No new `data/terms/<id>.json` | Workflow not run, Sheet has no rows, or Workflow permissions are read-only |
| Actions shows `failed ... keeping previous data` | Wrong `/exec` link, access not set to anyone, or `"ok"` is not true |
| Site says data not found | `id` does not match the file name, or GitHub Pages has not updated yet |
| Old term data changes | Old term still `"live": true`, or the old `/exec` link was reused (the tests warn about this) |

**Contacts** (fill in): GitHub repo owner: ____ / Google Sheet owner: ____ / Account that deploys Apps Script: ____

## ตรวจห้องสอบชนกัน / Room-clash check

ทุกครั้งที่ซิงก์ ระบบตรวจรายการสอบที่ชนกัน และพิมพ์รายการไว้ในล็อกของ Actions (และสรุปของงาน) โดยไม่หยุดการอัปเดตหน้าเว็บ หน้าเว็บไม่เปลี่ยน
- ชนกัน = วันเดียวกัน + เวลาทับกัน + ห้องสอบเดียวกัน (หรือห้องเรียนเดียวกัน)
- ไม่ถือว่าชนถ้าเป็นวิชาเดียวกัน และครูคนเดียวกัน (สอบรวม)
- ชื่อครูสะกดต่างกันแม้นิดเดียวจะถูกรายงานว่าชน (แจ้งเตือนเกินดีกว่าพลาด)
- ข้อความสำหรับไฮไลต์ใน Google Sheet อยู่ที่ [docs/sheet-clash-rule.md](docs/sheet-clash-rule.md) (ยังไม่ได้ทดสอบกับ Sheet จริง)

On every sync the system looks for clashing exams and lists them in the Actions log and job summary. It never blocks the update and the public site does not change.
- Clash = same date + overlapping times + same exam room (or same classroom).
- Not a clash when the subject and the teacher are both the same (combined exam).
- Teacher names spelled even slightly differently are reported as a clash (a false alarm is better than a miss).
- Paste-in text for highlighting clashes in the Google Sheet is in [docs/sheet-clash-rule.md](docs/sheet-clash-rule.md) (not tested on the real Sheet).

## อัปโหลดขึ้น GitHub Pages

อัปโหลด: `index.html`, `site.webmanifest`, `exam/`, `shared/`, `assets/`, `data/`, `data-sync/sync-data.mjs`, `data-sync/clashes.mjs`, `.github/workflows/sync-data.yml`
ไม่ต้องอัปโหลด: `*.test.js`, `package.json`, `README.md`, `docs/`

หลังแก้ CSS/JS ให้เปลี่ยนเลข `?v=` ใน `index.html` ทุกจุด (รวมใน `<script type="importmap">`) ให้เป็นเลขเดียวกัน เทสต์จะตรวจให้

ต้องเปิด **Settings > Actions > General > Workflow permissions > Read and write permissions** เพื่อให้ Actions บันทึกไฟล์ข้อมูลได้

## การตรวจสอบ

```
npm test
```

ตรวจ: ซิงก์ข้อมูล (เทอมเก่าไม่ถูกแตะ), การตรวจห้องสอบชนกัน, `terms.json` (id ไม่ซ้ำ, live เทอมเดียว, ไม่ใช้ลิงก์ซ้ำ), ตรรกะตารางสอบ, ลำดับ fallback ของการโหลด, CSS ใช้เฉพาะ token จาก `theme.css`, เลข `?v=` ตรงกัน

ตรวจด้วยมือ: เปิดหน้าเว็บ เลือกภาคเรียนและห้องเรียน ตารางต้องแสดงครบทั้งสองสัปดาห์ และกดรายการสอบเพื่อดูรายละเอียดได้
