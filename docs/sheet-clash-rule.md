# กฎไฮไลต์ห้องสอบชนกันใน Google Sheet / Room-clash highlight rule for the Sheet

> ข้อความนี้เป็นแนวทางที่เขียนไว้ให้คัดลอกไปใช้ ยังไม่ได้ทดสอบกับ Sheet จริง เพราะโค้ด Sheet/Apps Script ไม่ได้อยู่ในรีโปนี้
> This is paste-in text only. It has NOT been tested on your real Sheet, because the Sheet and Apps Script are not in this repo.

## กติกา / The rule
แถวสองแถว "ชนกัน" เมื่อ วันที่เดียวกัน + เวลาทับกัน + ห้องสอบเดียวกัน
ยกเว้นเป็น วิชาเดียวกัน และ ครูคนเดียวกัน (สอบรวม) ซึ่งทำได้

Two rows clash when they have the same date, overlapping times and the same exam room.
Same subject AND same teacher is a combined exam and is allowed.
The repo's sync (`data-sync/clashes.mjs`) uses exactly this rule, and also reports one classroom with two overlapping exams.

## วิธีใช้ / How to use
1. เปิดแท็บที่เก็บคำตอบแบบสำรวจ / Open the tab with the survey answers.
2. ดูว่าคอลัมน์ใดเป็นอะไร แล้วแทนตัวอักษรในสูตรด้านล่าง (ตัวอย่างสมมติ) / Map the columns, then replace the letters below (assumed example):

| ตัวอักษร / Letter | ข้อมูล / Field |
|---|---|
| A | code (รหัสวิชา) |
| B | teacher (ครู) |
| C | date (วันที่) |
| D | start (เวลาเริ่ม) |
| E | end (เวลาสิ้นสุด) |
| F | exam_room (ห้องสอบ) |

3. เลือกช่วงข้อมูล (เช่น `A2:F`) > Format > Conditional formatting > Custom formula is > วางสูตร > เลือกพื้นสีแดง
   Select the range (for example `A2:F`) > Format > Conditional formatting > Custom formula is > paste the formula > choose a red fill.

## สูตร / Formula
```
=AND($F2<>"", $C2<>"", $D2<>"", $E2<>"",
  COUNTIFS($C$2:$C,$C2,$F$2:$F,$F2,$D$2:$D,"<"&$E2,$E$2:$E,">"&$D2)
  - COUNTIFS($C$2:$C,$C2,$F$2:$F,$F2,$D$2:$D,"<"&$E2,$E$2:$E,">"&$D2,$A$2:$A,$A2,$B$2:$B,$B2) > 0)
```
สูตรนี้นับแถวที่ชนกัน (รวมแถวตัวเอง) แล้วลบแถวที่เป็นวิชาและครูเดียวกัน แถวตัวเองถูกหักออกพอดี จึงไฮไลต์เฉพาะแถวที่ชนกับวิชา/ครูอื่น
It counts overlapping rows in the same room (including the row itself), then subtracts those with the same subject and teacher (which includes itself), so only a clash with a different subject or teacher is highlighted.

### ข้อจำกัด / Limits
- ใช้ได้เมื่อ วันที่ และเวลา เป็นค่าวันที่/เวลาจริงของ Sheet และเก็บแบบเดียวกันทุกแถว ถ้าเป็นข้อความ เช่น "8.30 น." การเปรียบเทียบ `<` `>` จะไม่ถูกต้อง ต้องแปลงเป็นเวลาก่อน หรือใช้การตรวจที่ฝั่ง sync อย่างเดียว
- It only works when date and time are real Sheet date/time values stored the same way in every row. With text such as "8.30 น." the `<` and `>` comparisons are wrong; convert them first, or rely on the sync check only.
- การตรวจที่ sync (GitHub Actions) ใช้ได้กับข้อความแบบในข้อมูลปัจจุบัน และเป็นตัวตัดสินสุดท้าย / The sync check understands the text format in the current data and is the reference check.
