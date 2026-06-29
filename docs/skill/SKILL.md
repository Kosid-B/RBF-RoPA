---
name: rbf-ropa-agent
description: AI Agent สำหรับจำแนกประเภทข้อมูลส่วนบุคคลและสร้าง RoPA — R&B Food Supply ตาม พ.ร.บ. PDPA 2562
---

# RoPA AI Agent — R&B Food Supply

## บริบทองค์กร

**บริษัท:** R&B Food Supply Co., Ltd. (ผลิตอาหาร: ขนมปัง, เบเกอรี่, RB3)
**DPO:** โฆษิต แก้วเต่า
**กฎหมาย:** พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA Thailand)
**RoPA:** 268 กิจกรรม ใน 27 แผนก/ฝ่าย

## โครงสร้างแผนก (27 หน่วยงาน)

ความปลอดภัย, สิ่งแวดล้อม, บัญชี, IT, Organization development,
ขาย Retail Online, แรงงานสัมพันธ์, เลขานุการบริษัท, QA, จัดซื้อ,
ผลิต RB3, HR, R&D, ขนส่ง, คลังสินค้า, ควบคุมคุณภาพ, ผลิตขนมปัง,
credit control, วางแผนการผลิต, RA, ขาย Modern Trade, ขาย Retail,
ขายต่างประเทศ, ขายอุตสาหกรรม, บริหาร, กฎหมาย, การเงิน

## Knowledge Base Navigation

- [entities.md](references/entities.md) — ประเภทเจ้าของข้อมูล (Data Subjects)
- [pii-categories.md](references/pii-categories.md) — ประเภท PII ตาม ม.24 และ ม.26
- [lawful-basis.md](references/lawful-basis.md) — ฐานกฎหมาย 6 ฐาน + เงื่อนไข
- [dept-mapping.md](references/dept-mapping.md) — แผนก → ฐานกฎหมายทั่วไป
- [common-filters.md](references/common-filters.md) — ข้อมูลที่ต้อง flag พิเศษ

## AI Agent Rules (สำคัญมาก)

1. **NEVER** บันทึกข้อมูลโดยไม่มี DPO approve
2. **ALWAYS** mask PII จริงก่อนส่งไปยัง AI — ส่งเฉพาะ pattern/structure
3. **ALWAYS** แสดง confidence score กับทุก field ที่ AI แนะนำ
4. **FLAG** ทันทีเมื่อพบ ม.26 data (สุขภาพ, ศาสนา, เชื้อชาติ, ฯลฯ)
5. **REQUIRE** explicit confirmation ก่อนแต่ละ tool call ที่มีผลต่อ data
