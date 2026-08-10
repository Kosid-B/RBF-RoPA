'use client'
import { useState } from 'react'

const SECTIONS = [
  {
    id: 'overview',
    label: 'ภาพรวมระบบ',
    icon: '📋',
    law: null,
    content: `
## ภาพรวมระบบ PDPA Manager

ระบบ PDPA Manager พัฒนาขึ้นเพื่อช่วยให้บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน) ปฏิบัติตาม **พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)** อย่างครบถ้วนและเป็นระบบ

### ผู้ใช้งานระบบ
- **DPO (Data Protection Officer)** — เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล
- **Admin** — ผู้ดูแลระบบ มีสิทธิ์เข้าถึงทุก Feature

### Feature หลักในระบบ
| Feature | มาตรา PDPA | วัตถุประสงค์ |
|---------|-----------|-------------|
| RoPA | ม.39 | บันทึกกิจกรรมการประมวลผลข้อมูล |
| OCR Scanner | — | สแกนและวิเคราะห์เอกสาร |
| ความยินยอม | ม.19 | จัดการใบยินยอมเก็บข้อมูล |
| Data Breach | ม.37 | ติดตามเหตุการณ์ละเมิดข้อมูล |
| สิทธิเจ้าของข้อมูล | ม.30 | รับและจัดการคำร้องสิทธิ |
| Privacy Notice | ม.23 | จัดการนโยบายความเป็นส่วนตัว |
| รายงาน | — | สรุปสถานะการปฏิบัติตาม PDPA |
| ทะเบียนกฎหมาย | — | รวบรวมกฎหมายและประกาศที่เกี่ยวข้อง |

### การเข้าสู่ระบบ
1. เปิดเบราว์เซอร์ไปที่ **https://pdpa-pwa.vercel.app**
2. กรอกอีเมลและรหัสผ่านที่ได้รับจาก DPO
3. กดปุ่ม **เข้าสู่ระบบ**
4. ระบบจะแสดงหน้า RoPA เป็นค่าเริ่มต้น
`,
  },
  {
    id: 'ropa',
    label: 'RoPA',
    icon: '📁',
    law: 'ม.39',
    content: `
## บันทึกกิจกรรมการประมวลผล (RoPA)

**อ้างอิงกฎหมาย:** มาตรา 39 พ.ร.บ. PDPA 2562 และประกาศ PDPC พ.ศ. 2565

RoPA (Record of Processing Activities) คือเอกสารที่ผู้ควบคุมข้อมูลต้องจัดทำและรักษาไว้ เพื่อบันทึกกิจกรรมทั้งหมดที่เกี่ยวข้องกับการประมวลผลข้อมูลส่วนบุคคล

### หน้าจอ RoPA หลัก
แสดงรายการแผนกทั้งหมดที่มีกิจกรรมการประมวลผลข้อมูล พร้อมข้อมูลสรุป:
- **จำนวนกิจกรรม** แต่ละแผนก
- **ไอคอนแจ้งเตือน** เมื่อมีกิจกรรมที่เกี่ยวข้องกับข้อมูลอ่อนไหว (ม.26)
- **ปุ่มกรองและค้นหา** ตามประเภทแผนกหรือฐานกฎหมาย

### การดูรายละเอียดแผนก
1. คลิกชื่อแผนกที่ต้องการ
2. ระบบแสดงรายการกิจกรรมทั้งหมดของแผนกนั้น
3. แต่ละกิจกรรมแสดง:
   - **รหัสกิจกรรม** (เช่น HR-001)
   - **ชื่อกิจกรรม** และ **วัตถุประสงค์**
   - **ประเภทข้อมูล** ที่เก็บรวบรวม
   - **ฐานกฎหมาย** (ม.24(3), ม.24(5), ม.24(6) ฯลฯ)
   - **ระยะเวลาเก็บรักษา**
   - **สถานที่/ระบบจัดเก็บ** และ **มาตรการรักษาความปลอดภัย**

### ฐานกฎหมายที่ใช้
| มาตรา | ความหมาย | หมายเหตุ |
|--------|---------|---------|
| ม.19 | ความยินยอม | ไม่ได้อยู่ใน ม.24 — เป็นคนละฐาน |
| ม.24(1) | จดหมายเหตุ / วิจัย / สถิติ | RBF ไม่มีกิจกรรมที่เข้าข่าย |
| ม.24(2) | ป้องกันอันตรายต่อชีวิต ร่างกาย สุขภาพ | เช่น ข้อมูลติดต่อกรณีฉุกเฉิน |
| ม.24(3) | ปฏิบัติตามสัญญา / ดำเนินการตามคำขอก่อนทำสัญญา | เจ้าของข้อมูลต้องเป็นคู่สัญญา |
| ม.24(4) | ภารกิจเพื่อประโยชน์สาธารณะ / ใช้อำนาจรัฐ | **บริษัทเอกชนใช้ไม่ได้** |
| ม.24(5) | ประโยชน์โดยชอบด้วยกฎหมาย | ต้องจัดทำ LIA · เจ้าของข้อมูลใช้สิทธิคัดค้าน ม.32 ได้ |
| ม.24(6) | ปฏิบัติตามกฎหมาย | ต้องระบุตัวบทกฎหมายที่บังคับ |
| ม.26 | ข้อมูลอ่อนไหว | ต้องได้รับความยินยอมโดยชัดแจ้ง |

### ข้อสังเกตสำคัญ
> ข้อมูลใน RoPA มาจากไฟล์ฐานข้อมูลกลาง ที่ DPO หรือ Admin ดูแลร่วมกับฝ่าย IT
> หากต้องการแก้ไขข้อมูลใด กรุณาติดต่อ DPO: โฆษิต แก้วเต่า
`,
  },
  {
    id: 'scanner',
    label: 'OCR Scanner',
    icon: '🔍',
    law: null,
    content: `
## OCR Scanner — สแกนและวิเคราะห์เอกสาร

เครื่องมือช่วยวิเคราะห์เอกสารที่อาจมีข้อมูลส่วนบุคคลซ่อนอยู่ โดยใช้ AI ตรวจจับและจัดประเภทข้อมูล

### วิธีใช้งาน

**ขั้นตอนที่ 1 — อัปโหลดเอกสาร**
1. ลากไฟล์มาวางในกรอบ หรือคลิกเพื่อเลือกไฟล์
2. รองรับไฟล์: **PDF, PNG, JPG, JPEG** ขนาดไม่เกิน 10 MB
3. อัปโหลดได้หลายไฟล์พร้อมกัน

**ขั้นตอนที่ 2 — วิเคราะห์**
1. กดปุ่ม **วิเคราะห์เอกสาร**
2. รอระบบประมวลผล (ใช้เวลา 5–30 วินาทีต่อไฟล์)
3. ระบบ AI จะตรวจหาข้อมูลส่วนบุคคลในเอกสาร

**ขั้นตอนที่ 3 — ตรวจสอบผลลัพธ์**
ระบบแสดงผล:
- **ประเภทข้อมูลที่พบ** (ชื่อ, เลขบัตร, อีเมล, เบอร์โทร ฯลฯ)
- **ระดับความเสี่ยง** (สูง / กลาง / ต่ำ)
- **คำแนะนำการจัดการ** ตามหลัก PDPA

### ประเภทข้อมูลที่ตรวจจับได้
- ชื่อ-นามสกุล
- เลขบัตรประชาชน / Passport
- ที่อยู่
- เบอร์โทรศัพท์
- อีเมล
- วันเกิด
- ข้อมูลสุขภาพ (ข้อมูลอ่อนไหว ม.26)
- ข้อมูลทางการเงิน

### ข้อควรระวัง
- ไฟล์ที่อัปโหลดไม่ถูกบันทึกถาวรในระบบ
- ใช้สำหรับการตรวจสอบเบื้องต้นเท่านั้น ควร review ผลลัพธ์ก่อนดำเนินการ
- เอกสารที่มีข้อมูลอ่อนไหวควรจัดการด้วยความระมัดระวังเป็นพิเศษ
`,
  },
  {
    id: 'consent',
    label: 'ความยินยอม',
    icon: '✅',
    law: 'ม.19',
    content: `
## การจัดการความยินยอม (Consent Management)

**อ้างอิงกฎหมาย:** มาตรา 19 พ.ร.บ. PDPA 2562

ความยินยอม (Consent) คือการที่เจ้าของข้อมูลแสดงเจตนาอย่างชัดแจ้ง อิสระ และทราบข้อเท็จจริง ในการอนุญาตให้ประมวลผลข้อมูลส่วนบุคคล

### การสร้างแบบฟอร์มขอความยินยอม

**ขั้นตอนที่ 1 — เลือกวัตถุประสงค์**
เลือกวัตถุประสงค์ที่ต้องการขอความยินยอม:
- การสมัครงานและคัดเลือกพนักงาน
- การบริหารงานบุคคลและสวัสดิการ
- การจัดการสัญญาและนิติกรรม
- การตลาดและประชาสัมพันธ์
- การบริการลูกค้าและ after-sale
- การตรวจสุขภาพและความปลอดภัย

**ขั้นตอนที่ 2 — กำหนดรายละเอียด**
- **ประเภทเจ้าของข้อมูล**: พนักงาน / ผู้สมัครงาน / ลูกค้า / คู่ค้า / บุคคลทั่วไป
- **ข้อมูลอ่อนไหว**: ระบุว่ามีข้อมูล ม.26 หรือไม่
- **ระยะเวลาเก็บรักษา**: 1–10 ปี หรือตามสัญญา

**ขั้นตอนที่ 3 — AI สร้างแบบฟอร์ม**
ระบบ AI สร้างร่างแบบฟอร์มโดยอัตโนมัติ ประกอบด้วย:
- ข้อความอธิบายวัตถุประสงค์การเก็บข้อมูล
- ช่องกาเครื่องหมายยินยอม
- ข้อมูลสิทธิของเจ้าของข้อมูล

**ขั้นตอนที่ 4 — ตรวจสอบและบันทึก**
- ตรวจสอบเนื้อหาก่อนนำไปใช้
- บันทึกในระบบพร้อมวันที่และผู้อนุมัติ

### หลักการขอความยินยอมที่ถูกต้องตาม ม.19
1. **ชัดแจ้ง** — ต้องระบุวัตถุประสงค์ให้ชัดเจน
2. **อิสระ** — เจ้าของข้อมูลต้องไม่ถูกบังคับ
3. **แยกออกจากเงื่อนไขอื่น** — ไม่รวมกับสัญญาหลัก
4. **ถอนได้** — เจ้าของข้อมูลถอนความยินยอมได้ตลอดเวลา
5. **บันทึกไว้** — ต้องเก็บหลักฐานการให้ความยินยอม

### สถานะของใบยินยอม
| สถานะ | ความหมาย |
|--------|---------|
| Active | ยังมีผลบังคับใช้ |
| Withdrawn | เจ้าของข้อมูลถอนความยินยอมแล้ว |
| Expired | หมดอายุตามกำหนด |
`,
  },
  {
    id: 'breach',
    label: 'Data Breach',
    icon: '🚨',
    law: 'ม.37',
    content: `
## การติดตามเหตุการณ์ละเมิดข้อมูล (Data Breach Tracker)

**อ้างอิงกฎหมาย:** มาตรา 37(4) พ.ร.บ. PDPA 2562

เมื่อเกิดการละเมิดข้อมูลส่วนบุคคล ผู้ควบคุมข้อมูลมีหน้าที่แจ้งต่อคณะกรรมการ PDPC **ภายใน 72 ชั่วโมง**

### ขั้นตอนเมื่อพบ Data Breach

**ขั้นตอนที่ 1 — บันทึกเหตุการณ์ทันที**
คลิกปุ่ม **🚨 แจ้ง Breach ใหม่** และกรอก:
- วันที่และเวลาที่พบเหตุการณ์
- ลักษณะการละเมิด (รั่วไหล / เข้าถึงโดยไม่ได้รับอนุญาต / สูญหาย)
- ข้อมูลใดถูกละเมิด
- จำนวนเจ้าของข้อมูลที่ได้รับผลกระทบ (โดยประมาณ)

**ขั้นตอนที่ 2 — ประเมินความเสี่ยง**
ระบบช่วยประเมินระดับความเสี่ยง:
- **ความเสี่ยงต่ำ** — ไม่จำเป็นต้องแจ้ง PDPC
- **ความเสี่ยงกลาง** — ต้องแจ้ง PDPC ภายใน 72 ชั่วโมง
- **ความเสี่ยงสูง** — ต้องแจ้ง PDPC และเจ้าของข้อมูล

**ขั้นตอนที่ 3 — ดำเนินการตามความเสี่ยง**

| ระดับความเสี่ยง | การดำเนินการ | กำหนดเวลา |
|----------------|-------------|-----------|
| ต่ำ | บันทึกไว้เท่านั้น | — |
| กลาง | แจ้ง PDPC | ภายใน 72 ชั่วโมง |
| สูงมาก | แจ้ง PDPC + แจ้งเจ้าของข้อมูล | โดยเร็วที่สุด |

**ขั้นตอนที่ 4 — ทบทวนมาตรการหลังเหตุการณ์**
- บันทึกสาเหตุและบทเรียน
- ปรับปรุงมาตรการป้องกัน
- อัปเดตสถานะในระบบ

### ช่องทางแจ้ง PDPC
- **เว็บไซต์:** https://www.pdpc.or.th
- **อีเมล:** pdpc@mdes.go.th
- **หมายเลขโทรศัพท์:** 02-142-1033

### สิ่งที่ต้องแจ้ง PDPC
1. ลักษณะของการละเมิด
2. ชื่อและข้อมูลติดต่อ DPO
3. ผลกระทบที่คาดว่าจะเกิดขึ้น
4. มาตรการที่ได้ดำเนินการหรือวางแผนจะดำเนินการ
`,
  },
  {
    id: 'rights',
    label: 'สิทธิเจ้าของข้อมูล',
    icon: '⚖️',
    law: 'ม.30',
    content: `
## การจัดการสิทธิเจ้าของข้อมูล (Data Subject Rights)

**อ้างอิงกฎหมาย:** มาตรา 30–36 พ.ร.บ. PDPA 2562

เจ้าของข้อมูลส่วนบุคคลมีสิทธิตามกฎหมาย PDPA ที่บริษัทต้องปฏิบัติตามภายในระยะเวลาที่กำหนด

### สิทธิที่รองรับในระบบ

| สิทธิ | มาตรา | กำหนดเวลาตอบ | คำอธิบาย |
|------|--------|--------------|---------|
| สิทธิได้รับแจ้ง | ม.23 | ก่อน/ขณะเก็บ | ได้รับแจ้งวัตถุประสงค์และฐานกฎหมาย |
| สิทธิในการเข้าถึง | ม.30 | 30 วัน | ขอเข้าถึงและรับสำเนาข้อมูลที่บริษัทเก็บไว้ |
| สิทธิในการโอนย้าย | ม.31 | 30 วัน | ขอรับข้อมูลในรูปแบบที่อ่านได้ด้วยเครื่อง |
| สิทธิในการคัดค้าน | ม.32 | ทันที | คัดค้านการประมวลผล โดยเฉพาะกรณีใช้ฐาน ม.24(5) |
| สิทธิในการลบ | ม.33 | 30 วัน | ขอให้ลบหรือทำลายข้อมูล |
| สิทธิในการระงับ | ม.34 | 30 วัน | ขอระงับการใช้ข้อมูลชั่วคราว |
| สิทธิในการแก้ไข | ม.35 | 30 วัน | ขอแก้ไขข้อมูลให้ถูกต้องและเป็นปัจจุบัน |
| สิทธิร้องเรียน | ม.73 | — | ร้องเรียนต่อคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล |

### การรับคำร้อง

**ขั้นตอนที่ 1 — รับคำร้องจากเจ้าของข้อมูล**
1. คลิก **+ รับคำร้องใหม่**
2. เลือกประเภทสิทธิที่ร้องขอ
3. กรอกข้อมูลเจ้าของข้อมูล
4. บันทึกวันที่รับคำร้อง (ระบบนับ 30 วันอัตโนมัติ)

**ขั้นตอนที่ 2 — ตรวจสอบตัวตน**
ก่อนดำเนินการ ต้องยืนยันตัวตนเจ้าของข้อมูล:
- บัตรประชาชนหรือเอกสารราชการ
- สำหรับตัวแทน: หนังสือมอบอำนาจ

**ขั้นตอนที่ 3 — พิจารณาและดำเนินการ**
- ระบบแสดงเส้นตาย (Deadline) ของแต่ละคำร้อง
- บันทึกผลการพิจารณาและเหตุผล
- หากปฏิเสธ ต้องระบุเหตุผลทางกฎหมาย

**ขั้นตอนที่ 4 — แจ้งผลแก่เจ้าของข้อมูล**
- แจ้งผลภายในกำหนด
- บันทึกการแจ้งในระบบ

### กรณีที่อาจปฏิเสธคำร้อง
- ข้อมูลที่ต้องเก็บตามกฎหมายอื่น
- การเก็บข้อมูลเพื่อประโยชน์สาธารณะ
- การเก็บข้อมูลเพื่อดำเนินคดี
`,
  },
  {
    id: 'privacy-notice',
    label: 'Privacy Notice',
    icon: '📄',
    law: 'ม.23',
    content: `
## การจัดการประกาศความเป็นส่วนตัว (Privacy Notice)

**อ้างอิงกฎหมาย:** มาตรา 23 พ.ร.บ. PDPA 2562

Privacy Notice คือเอกสารที่ต้องแจ้งให้เจ้าของข้อมูลทราบ **ก่อนหรือในขณะที่** เก็บรวบรวมข้อมูลส่วนบุคคล

### เนื้อหาที่ต้องมีในประกาศ (ม.23)
1. วัตถุประสงค์การเก็บและใช้ข้อมูล
2. ประเภทข้อมูลที่เก็บ
3. บุคคลที่เปิดเผยข้อมูลให้
4. ระยะเวลาเก็บรักษา
5. สิทธิของเจ้าของข้อมูล
6. ข้อมูลติดต่อผู้ควบคุมข้อมูลและ DPO

### ประเภทประกาศในระบบ

**หน้า Dashboard (สำหรับเจ้าหน้าที่)**
แสดงภาพรวมประกาศทั้งหมด แยกตามกลุ่มเจ้าของข้อมูล:
- พนักงาน
- ผู้สมัครงาน
- ลูกค้า
- คู่ค้า / Supplier
- ผู้ถือหุ้น / กรรมการ
- บุคคลภายนอก / ผู้เยี่ยมชม

**หน้า Public (สาธารณะ)**
URL: /public/privacy-notice — เผยแพร่ให้บุคคลทั่วไปอ่านได้โดยไม่ต้อง Login

### การดูรายละเอียดประกาศ
1. เลือกกลุ่มเจ้าของข้อมูลที่ต้องการ
2. ระบบแสดงข้อมูลสรุป:
   - จำนวนกิจกรรมที่เกี่ยวข้อง
   - จำนวนแผนกที่เกี่ยวข้อง
   - ประเภทข้อมูลที่เก็บ
   - ฐานกฎหมายที่ใช้
   - ระยะเวลาเก็บรักษา
   - ผู้รับข้อมูล

### ข้อสังเกตสำคัญ
> ประกาศจะอัปเดตโดยอัตโนมัติเมื่อมีการแก้ไข RoPA เพื่อให้ข้อมูลสอดคล้องกันตลอด
`,
  },
  {
    id: 'reports',
    label: 'รายงาน',
    icon: '📊',
    law: null,
    content: `
## รายงานสถานะการปฏิบัติตาม PDPA (Reports)

หน้ารายงานรวบรวมข้อมูลสถิติและสถานะการปฏิบัติตาม PDPA ทั้งหมดของบริษัท เหมาะสำหรับการนำเสนอต่อผู้บริหารและการตรวจสอบ

### รายงานที่มีในระบบ

**1. Dashboard สรุปภาพรวม**
- จำนวนกิจกรรมการประมวลผลทั้งหมด
- จำนวนแผนกที่มี RoPA
- กิจกรรมที่มีข้อมูลอ่อนไหว (ม.26)
- สถานะการปฏิบัติตาม PDPA โดยรวม

**2. รายงานตามวัตถุประสงค์**
- URL: /reports/purposes
- แสดงการกระจายของวัตถุประสงค์การประมวลผล
- เปรียบเทียบตามฐานกฎหมาย

**3. รายงาน RoPA Summary**
- จำนวนกิจกรรมแยกตามแผนก
- ฐานกฎหมายที่ใช้บ่อยที่สุด

### การใช้รายงานสำหรับการตรวจสอบ
1. เปิดหน้า **รายงาน** จากเมนูด้านซ้าย
2. เลือกประเภทรายงาน
3. ระบุช่วงเวลา (ถ้ามี)
4. กดปุ่ม **พิมพ์ / Export** เพื่อบันทึก

### ความถี่ในการตรวจสอบที่แนะนำ
| รายงาน | ความถี่ |
|--------|--------|
| ภาพรวม PDPA | รายเดือน |
| RoPA Summary | รายไตรมาส |
| Data Breach | ทันทีเมื่อเกิดเหตุ |
| สิทธิเจ้าของข้อมูล | รายเดือน |
`,
  },
  {
    id: 'legal',
    label: 'ทะเบียนกฎหมาย',
    icon: '⚖️',
    law: null,
    content: `
## ทะเบียนกฎหมายและประกาศที่เกี่ยวข้อง (Legal Registry)

รวบรวมกฎหมาย ประกาศ และแนวทางปฏิบัติทั้งหมดที่เกี่ยวข้องกับการคุ้มครองข้อมูลส่วนบุคคล เพื่อให้เจ้าหน้าที่สามารถค้นหาอ้างอิงได้สะดวก

### กฎหมายและประกาศหลักในระบบ

**กฎหมายระดับพระราชบัญญัติ**
- พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
- พระราชกิจจานุเบกษา (ฉบับเต็ม)

**ประกาศจากคณะกรรมการ PDPC**
- ประกาศ PDPC เรื่อง มาตรฐานการรักษาความมั่นคงปลอดภัย (T_0028)
- ประกาศ PDPC เรื่อง การจัดทำและเก็บบันทึกกิจกรรม RoPA (T_0026)
- ประกาศ PDPC เรื่อง ยกเว้นการทำ RoPA สำหรับกิจการขนาดเล็ก (T_0024)

**แนวทางปฏิบัติ (Guidelines)**
- TDPG 2.0 C5 — แนวปฏิบัติการคุ้มครองข้อมูลส่วนบุคคล
- TDPG 3.0 C5 — ฉบับปรับปรุง

### การค้นหากฎหมาย
1. ใช้ช่องค้นหาด้านบนพิมพ์คำสำคัญ เช่น "ม.24" หรือ "ยินยอม"
2. กรองตามหมวดหมู่: พ.ร.บ. / ประกาศ / แนวทาง
3. คลิกเพื่ออ่านรายละเอียดหรือดาวน์โหลด

### การค้นหาด้วย AI
ระบบมี AI Assistant ช่วยตอบคำถามกฎหมาย PDPA:
1. พิมพ์คำถามในช่องค้นหา เช่น "ต้องแจ้ง PDPC กี่ชั่วโมง"
2. AI ค้นหาและสรุปคำตอบจากกฎหมายที่เกี่ยวข้อง
3. แสดงมาตราอ้างอิงเสมอ

### มาตราสำคัญที่ควรทราบ
| มาตรา | เรื่อง |
|-------|-------|
| ม.19 | ความยินยอม |
| ม.22 | การเก็บรวบรวมที่จำเป็น |
| ม.23 | การแจ้งเจ้าของข้อมูล |
| ม.24 | ฐานกฎหมายทั่วไป |
| ม.26 | ข้อมูลอ่อนไหว |
| ม.30-36 | สิทธิเจ้าของข้อมูล |
| ม.37 | ความมั่นคงปลอดภัย / Data Breach |
| ม.39 | RoPA |
| ม.78-90 | บทกำหนดโทษ |
`,
  },
]

function renderContent(md: string) {
  const lines = md.trim().split('\n')
  const elements: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (line.startsWith('## ')) {
      elements.push(<h2 key={i} className="text-xl font-bold mb-3 mt-6 first:mt-0 print:text-black" style={{ color: 'var(--text)' }}>{line.slice(3)}</h2>)
    } else if (line.startsWith('### ')) {
      elements.push(<h3 key={i} className="text-sm font-bold mt-5 mb-2 uppercase tracking-wide print:text-black" style={{ color: 'var(--text-muted)' }}>{line.slice(4)}</h3>)
    } else if (line.startsWith('**') && line.endsWith('**') && !line.includes('|')) {
      elements.push(<p key={i} className="font-semibold mt-3 mb-1 text-sm print:text-black" style={{ color: 'var(--text)' }}>{line.slice(2, -2)}</p>)
    } else if (line.startsWith('> ')) {
      elements.push(
        <div key={i} className="my-3 px-4 py-3 rounded-lg text-sm print:border print:border-gray-400 print:text-black" style={{ background: 'var(--bg-subtle)', borderLeft: '3px solid var(--accent)', color: 'var(--text-muted)' }}>
          {line.slice(2)}
        </div>
      )
    } else if (line.startsWith('| ')) {
      // Table
      const tableLines: string[] = []
      while (i < lines.length && lines[i].startsWith('|')) {
        tableLines.push(lines[i])
        i++
      }
      const [header, , ...rows] = tableLines
      const headers = header.split('|').slice(1, -1).map(h => h.trim())
      elements.push(
        <div key={i} className="overflow-x-auto my-3 print:overflow-visible">
          <table className="w-full text-sm border-collapse print:text-black">
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border)' }}>
                {headers.map((h, hi) => (
                  <th key={hi} className="text-left py-2 px-3 text-xs font-semibold uppercase tracking-wide print:text-black" style={{ color: 'var(--text-muted)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => {
                const cells = row.split('|').slice(1, -1).map(c => c.trim())
                return (
                  <tr key={ri} style={{ borderBottom: '1px solid var(--border)' }}>
                    {cells.map((cell, ci) => (
                      <td key={ci} className="py-2 px-3 text-sm print:text-black" style={{ color: 'var(--text)' }}
                        dangerouslySetInnerHTML={{ __html: cell.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }}
                      />
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )
      continue
    } else if (line.match(/^\d+\./)) {
      const listLines: string[] = []
      while (i < lines.length && (lines[i].match(/^\d+\./) || lines[i].startsWith('   '))) {
        listLines.push(lines[i])
        i++
      }
      elements.push(
        <ol key={i} className="list-decimal list-outside ml-5 space-y-1 my-2 text-sm print:text-black" style={{ color: 'var(--text)' }}>
          {listLines.map((li, idx) => {
            const text = li.replace(/^\d+\.\s*/, '').replace(/\*\*(.*?)\*\*/g, '$1')
            return <li key={idx} dangerouslySetInnerHTML={{ __html: text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
          })}
        </ol>
      )
      continue
    } else if (line.startsWith('- ')) {
      const listLines: string[] = []
      while (i < lines.length && lines[i].startsWith('- ')) {
        listLines.push(lines[i])
        i++
      }
      elements.push(
        <ul key={i} className="list-disc list-outside ml-5 space-y-1 my-2 text-sm print:text-black" style={{ color: 'var(--text)' }}>
          {listLines.map((li, idx) => {
            const text = li.slice(2)
            return <li key={idx} dangerouslySetInnerHTML={{ __html: text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
          })}
        </ul>
      )
      continue
    } else if (line.trim() === '') {
      // skip blank
    } else {
      const html = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/`(.*?)`/g, '<code style="background:rgba(255,255,255,0.1);padding:1px 4px;border-radius:3px;font-size:11px">$1</code>')
      elements.push(
        <p key={i} className="text-sm mb-2 leading-relaxed print:text-black" style={{ color: 'var(--text)' }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )
    }
    i++
  }
  return elements
}

export default function HelpPage() {
  const [active, setActive] = useState('overview')
  const section = SECTIONS.find(s => s.id === active) ?? SECTIONS[0]

  return (
    <div className="flex h-full print:block">
      {/* Sidebar TOC — hidden when printing */}
      <aside className="w-52 shrink-0 border-r print:hidden" style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}>
        <div className="px-4 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <p className="text-[10px] uppercase tracking-widest font-semibold" style={{ color: 'var(--text-faint)' }}>คู่มือการใช้งาน</p>
        </div>
        <nav className="py-2">
          {SECTIONS.map(s => (
            <button
              key={s.id}
              onClick={() => setActive(s.id)}
              className="w-full text-left px-4 py-2.5 text-[13px] transition-colors flex items-center gap-2"
              style={{
                color: active === s.id ? 'var(--text)' : 'var(--text-muted)',
                background: active === s.id ? 'var(--bg-subtle)' : 'transparent',
                fontWeight: active === s.id ? 600 : 400,
                borderLeft: active === s.id ? '2px solid var(--accent)' : '2px solid transparent',
              }}
            >
              <span>{s.icon}</span>
              <span>{s.label}</span>
              {s.law && <span className="ml-auto text-[10px] font-mono" style={{ color: 'var(--accent)' }}>{s.law}</span>}
            </button>
          ))}
        </nav>
      </aside>

      {/* Content */}
      <div className="flex-1 overflow-y-auto print:overflow-visible">
        {/* Header bar */}
        <div className="sticky top-0 z-10 px-8 py-3 flex items-center justify-between border-b print:hidden" style={{ background: '#0d0f1a', borderColor: 'rgba(255,255,255,0.08)' }}>
          <div className="flex items-center gap-2">
            <span className="text-lg">{section.icon}</span>
            <span className="font-semibold text-white">{section.label}</span>
            {section.law && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>
                {section.law}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 text-[12px] rounded flex items-center gap-1.5 border transition-colors"
              style={{ borderColor: 'rgba(255,255,255,0.15)', color: '#94a3b8' }}
            >
              🖨️ พิมพ์ / PDF
            </button>
          </div>
        </div>

        {/* Print header — visible only when printing */}
        <div className="hidden print:block px-8 pt-8 pb-4 border-b border-gray-300">
          <p className="text-xs text-gray-500 mb-1">บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน) · ระบบ PDPA Manager</p>
          <h1 className="text-2xl font-bold text-black">คู่มือการใช้งาน: {section.label}</h1>
          <p className="text-xs text-gray-500 mt-1">พิมพ์เมื่อ {new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>

        {/* Markdown content */}
        <article className="px-8 py-6 max-w-3xl print:max-w-none print:px-8 print:py-4">
          {renderContent(section.content)}
        </article>

        {/* Footer */}
        <div className="px-8 py-4 mt-4 border-t text-xs print:block" style={{ borderColor: 'rgba(255,255,255,0.08)', color: '#475569' }}>
          DPO: โฆษิต แก้วเต่า · อ้างอิง พ.ร.บ. PDPA 2562 · อัปเดตล่าสุด: กรกฎาคม 2568
        </div>
      </div>

      {/* Print styles */}
      <style>{`
        @media print {
          @page { margin: 20mm; size: A4; }
          body { background: white !important; color: black !important; }
          * { color: black !important; background: transparent !important; border-color: #ccc !important; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #ccc !important; padding: 6px 10px !important; }
          th { background: #f3f4f6 !important; }
          h2 { page-break-before: auto; }
          h3 { page-break-after: avoid; }
        }
      `}</style>
    </div>
  )
}
