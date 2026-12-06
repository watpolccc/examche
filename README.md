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

## เปิดเทอมใหม่ (ไม่ลบเทอมเก่า)

1. ใน Google Sheet / Apps Script ใส่ข้อมูลเทอมใหม่ (ใช้ URL เดิมหรือ URL ใหม่ก็ได้)
2. แก้ `data/terms.json`
   - เทอมเดิม: เปลี่ยน `"live": true` เป็น `"live": false` (ข้อมูลล่าสุดที่ซิงก์ไว้จะถูกเก็บเป็นประวัติ)
   - เพิ่มเทอมใหม่ไว้บนสุด:

```json
{
  "id": "2569-2",
  "label": "ภาคเรียนที่ 2/2569",
  "live": true,
  "sourceUrl": "https://script.google.com/.../exec"
}
```

3. อัปโหลด แล้วไปที่แท็บ **Actions > Sync exam schedule from Google Sheet > Run workflow** เพื่อสร้าง `data/terms/2569-2.json`
   (ต้องทำข้อ 2 ก่อนเปลี่ยนข้อมูลใน Sheet เสมอ ไม่เช่นนั้นเทอมเก่าจะถูกเขียนทับด้วยข้อมูลเทอมใหม่)

`id` ใช้ได้เฉพาะตัวอักษร ตัวเลข `-` และ `_` สัปดาห์สอบอ่านจากคอลัมน์ `status`/`week` อัตโนมัติ ไม่ต้องกำหนดล่วงหน้า

## อัปโหลดขึ้น GitHub Pages

อัปโหลด: `index.html`, `site.webmanifest`, `exam/`, `shared/`, `assets/`, `data/`, `data-sync/sync-data.mjs`, `.github/workflows/sync-data.yml`
ไม่ต้องอัปโหลด: `*.test.js`, `package.json`, `README.md`

หลังแก้ CSS/JS ให้เปลี่ยนเลข `?v=` ใน `index.html` ทุกจุด (รวมใน `<script type="importmap">`) ให้เป็นเลขเดียวกัน เทสต์จะตรวจให้

ต้องเปิด **Settings > Actions > General > Workflow permissions > Read and write permissions** เพื่อให้ Actions บันทึกไฟล์ข้อมูลได้

## การตรวจสอบ

```
npm test
```

ตรวจ: ซิงก์ข้อมูล (เทอมเก่าไม่ถูกแตะ), ตรรกะตารางสอบ, ลำดับ fallback ของการโหลด, CSS ใช้เฉพาะ token จาก `theme.css`, เลข `?v=` ตรงกัน

ตรวจด้วยมือ: เปิดหน้าเว็บ เลือกภาคเรียนและห้องเรียน ตารางต้องแสดงครบทั้งสองสัปดาห์ และกดรายการสอบเพื่อดูรายละเอียดได้
