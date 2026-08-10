/* รายงานการดำเนินงานระบบ PDPA Manager — RBF */
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  PageBreak, Header, Footer, PageNumber, LevelFormat,
} = require('docx')

const ROOT = path.resolve(__dirname, '..')
const OUT = path.join('D:', 'RBF_PDPA', 'RBF-PDPA-รายงานการดำเนินงาน.docx')

const FONT = 'Tahoma'
const INK = '111111', MUTED = '5A5A5A', ACCENT = 'CC1E1E'
const RULE = 'D0D0D0', HEAD_BG = 'F2F2F2'
const GREEN = '166534', AMBER = '92400E'

// ── ข้อมูลจริงจากระบบ ─────────────────────────────────────────────
const after = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/ropa-data.json'), 'utf8'))
const before = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/ropa-data.backup-prefix.json'), 'utf8'))
const review = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/lawbasis-changes.json'), 'utf8'))

const N = after.length
const countBy = (arr, fn) => arr.reduce((m, x) => (m[fn(x)] = (m[fn(x)] || 0) + 1, m), {})
const distA = countBy(after, r => (r.lawSection || '').trim())
const distB = countBy(before, r => (r.lawSection || '').trim())
const hhi = d => Object.values(d).reduce((s, c) => s + (c / N) ** 2, 0)
const mono = rows => {
  const by = {}
  rows.forEach(r => (by[r.dept] = by[r.dept] || []).push(r.lawSection))
  return Object.values(by).filter(v => new Set(v).size === 1 && v.length >= 5).length
}
const deptCount = new Set(after.map(r => r.dept)).size
const sensCount = after.filter(r => r.sensitive).length
const liaCount = distA['ม.24(5)'] || 0

// ── helpers ───────────────────────────────────────────────────────
const P = (text, o = {}) => new Paragraph({
  spacing: { after: o.after ?? 120, line: 300 },
  alignment: o.align,
  children: [new TextRun({
    text, font: FONT, size: o.size ?? 20,
    bold: o.bold, italics: o.italic, color: o.color ?? INK,
  })],
})
const H = (text, level, o = {}) => new Paragraph({
  heading: level,
  spacing: { before: o.before ?? (level === HeadingLevel.HEADING_1 ? 340 : 250), after: 130 },
  children: [new TextRun({
    text, font: FONT, bold: true, color: INK,
    size: level === HeadingLevel.HEADING_1 ? 29 : level === HeadingLevel.HEADING_2 ? 23 : 21,
  })],
})
const EYEBROW = text => new Paragraph({
  spacing: { after: 50 },
  children: [new TextRun({ text, font: FONT, size: 15, bold: true, color: MUTED, characterSpacing: 30 })],
})
const BULLET = text => new Paragraph({
  numbering: { reference: 'dash', level: 0 },
  spacing: { after: 75, line: 300 },
  children: [new TextRun({ text, font: FONT, size: 19, color: INK })],
})

function cell(text, w, o = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    shading: o.head ? { type: ShadingType.CLEAR, fill: HEAD_BG, color: 'auto' } : undefined,
    margins: { top: 75, bottom: 75, left: 110, right: 110 },
    children: (Array.isArray(text) ? text : [text]).map(t => new Paragraph({
      alignment: o.align,
      spacing: { after: 0, line: 265 },
      children: [new TextRun({
        text: String(t), font: FONT, size: o.size ?? 18,
        bold: o.head || o.bold, color: o.color ?? (o.head ? MUTED : INK),
      })],
    })),
  })
}
function table(widths, head, rows, opts = {}) {
  const total = widths.reduce((a, b) => a + b, 0)
  const al = opts.align || []
  return new Table({
    columnWidths: widths,
    width: { size: total, type: WidthType.DXA },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: RULE },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: RULE },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 3, color: 'E4E4E4' },
      insideVertical: { style: BorderStyle.SINGLE, size: 3, color: 'EDEDED' },
    },
    rows: [
      ...(head ? [new TableRow({
        tableHeader: true,
        children: head.map((h, i) => cell(h, widths[i], { head: true, align: al[i] })),
      })] : []),
      ...rows.map(r => new TableRow({
        children: r.map((c, i) => cell(
          typeof c === 'object' && !Array.isArray(c) ? c.t : c,
          widths[i],
          {
            align: al[i],
            bold: typeof c === 'object' && !Array.isArray(c) && c.bold,
            color: typeof c === 'object' && !Array.isArray(c) ? c.color : undefined,
          })),
      })),
    ],
  })
}
const R = AlignmentType.RIGHT
const C = AlignmentType.CENTER
const OK = { t: 'เสร็จสิ้น', bold: true, color: GREEN }
const PARTIAL = { t: 'รอ DPO', bold: true, color: AMBER }

const children = []

// ══ ปก ══
children.push(
  new Paragraph({ spacing: { before: 1300, after: 0 }, children: [
    new TextRun({ text: 'บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)', font: FONT, size: 18, color: MUTED }),
  ]}),
  new Paragraph({ spacing: { after: 480 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: INK } }, children: [
    new TextRun({ text: 'R&B FOOD SUPPLY PUBLIC COMPANY LIMITED', font: FONT, size: 15, color: MUTED, characterSpacing: 40 }),
  ]}),
  new Paragraph({ spacing: { after: 100 }, children: [
    new TextRun({ text: 'รายงานการดำเนินงาน', font: FONT, size: 46, bold: true, color: INK }),
  ]}),
  new Paragraph({ spacing: { after: 340 }, children: [
    new TextRun({ text: 'ระบบบริหารจัดการ PDPA', font: FONT, size: 46, bold: true, color: ACCENT }),
  ]}),
  P('PDPA Manager — การปรับปรุงระบบ การชำระข้อมูล และการแก้ไขความถูกต้องทางกฎหมาย', { size: 22, color: MUTED, after: 620 }),
)
children.push(table([2300, 6100], null, [
  ['ระบบ', 'PDPA Manager — https://pdpa-pwa.vercel.app'],
  ['สถาปัตยกรรม', 'Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS v4 · Redis Cloud · Vercel'],
  ['ขอบเขตข้อมูล', `${N} กิจกรรมการประมวลผล · ${deptCount} แผนก/ฝ่าย · ${sensCount} กิจกรรมข้อมูลอ่อนไหว`],
  ['เจ้าหน้าที่คุ้มครองข้อมูล', 'โฆษิต แก้วเต่า — DPO@rbsupply.co.th'],
  ['สถานะระบบ', { t: 'ขึ้นใช้งานจริงแล้ว (Production)', bold: true, color: GREEN }],
  ['ฉบับที่ / วันที่', '1.0 — 4 สิงหาคม 2569'],
].map(r => [{ t: r[0], bold: true }, r[1]])))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 1 บทสรุป ══
children.push(EYEBROW('EXECUTIVE SUMMARY'), H('1. บทสรุปผู้บริหาร', HeadingLevel.HEADING_1, { before: 0 }))
children.push(P(
  'การดำเนินงานครั้งนี้ครอบคลุมงาน 6 ด้าน ได้แก่ การปรับปรุงหน้าตาระบบทั้งหมด การชำระข้อมูลกิจกรรม ' +
  'การประมวลผลที่ซ้ำซ้อน การตรวจสอบและแก้ไขความถูกต้องของฐานกฎหมาย การเปิดให้พนักงานลงทะเบียนเข้าใช้ระบบเอง ' +
  'การสร้างเครื่องมือให้ DPO ทบทวนการแก้ไข และการเพิ่มความสามารถประเมินกิจกรรมจากเอกสารด้วยปัญญาประดิษฐ์'))
children.push(P(
  'ผลลัพธ์สำคัญที่สุดคือการค้นพบว่าความคลาดเคลื่อนของฐานกฎหมายในทะเบียน RoPA มิได้เกิดจากผู้กรอกข้อมูล ' +
  'แต่เกิดจากตัวระบบเองที่นิยามความหมายของมาตราไว้ไม่ตรงกันในหลายจุด ซึ่งได้แก้ไขที่ต้นเหตุแล้ว', { bold: true }))

children.push(H('ตัวชี้วัดก่อนและหลัง', HeadingLevel.HEADING_2))
children.push(table([3000, 1500, 1500, 2400],
  ['ตัวชี้วัด', 'ก่อน', 'หลัง', 'หมายเหตุ'],
  [
    ['กิจกรรมในทะเบียน RoPA', '588', String(N), 'ตัดรายการซ้ำออก'],
    ['จำนวนฐานกฎหมายที่ใช้', String(Object.keys(distB).length), String(Object.keys(distA).length), 'ตัดฐานที่ใช้ไม่ได้ออก'],
    ['ดัชนีความกระจุกตัว (HHI)', hhi(distB).toFixed(3), hhi(distA).toFixed(3), 'ยิ่งต่ำยิ่งพิจารณารายกิจกรรม'],
    ['แผนกที่ใช้ฐานเดียวล้วน', String(mono(before)), String(mono(after)), 'ที่เหลือมีเหตุผลรองรับ'],
    ['ฐาน ม.24(5) ประโยชน์โดยชอบ', String(distB['ม.24(5)'] || 0), String(liaCount), 'ต้องจัดทำ LIA ทุกรายการ'],
    ['จุดที่นิยามกฎหมายไม่ตรงกัน', '5', '0', 'รวมศูนย์เป็นแหล่งเดียว'],
  ], { align: [null, R, R, null] }))

children.push(H('สรุปสถานะงาน', HeadingLevel.HEADING_2))
children.push(table([700, 4600, 1500, 1600],
  ['ที่', 'งาน', 'สถานะ', 'ผลลัพธ์'],
  [
    ['1', 'ปรับธีมระบบเป็น Minimal / Swiss ทั้งระบบ', OK, '11 หน้า'],
    ['2', 'ชำระข้อมูลกิจกรรมที่ซ้ำซ้อน', OK, '588 → 303'],
    ['3', 'วิเคราะห์และแก้ไขฐานกฎหมาย', OK, 'แก้ 158 รายการ'],
    ['4', 'เปิดให้พนักงานลงทะเบียนเอง', OK, 'ใช้งานได้จริง'],
    ['5', 'หน้าทบทวนการแก้ไขสำหรับ DPO', OK, '158 รายการรอทบทวน'],
    ['6', 'ประเมินกิจกรรมจากเอกสารด้วย AI', OK, 'ครอบคลุม ม.24/26/28/DPIA'],
    ['7', 'ทบทวนและอนุมัติการแก้ไขฐานกฎหมาย', PARTIAL, `0 / ${review.length}`],
    ['8', 'จัดทำเอกสาร LIA', PARTIAL, `0 / ${liaCount}`],
  ], { align: [C, null, C, null] }))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 2 งานที่ดำเนินการ ══
children.push(EYEBROW('WORK COMPLETED'), H('2. รายละเอียดงานที่ดำเนินการ', HeadingLevel.HEADING_1, { before: 0 }))

children.push(H('2.1 การปรับปรุงหน้าตาระบบ', HeadingLevel.HEADING_2))
children.push(P(
  'ปรับระบบทั้งหมดเป็นรูปแบบ Minimal / Swiss ตามหลัก International Typographic Style ' +
  'เน้นพื้นที่ว่าง ใช้ตัวอักษรเป็นตัวนำ เส้นบางเพียง 1 พิกเซล และวางองค์ประกอบบนกริดที่แม่นยำ'))
children.push(
  BULLET('จัดทำชุดตัวแปรสีและระยะห่างกลางในไฟล์เดียว แล้วให้ทุกหน้าเรียกใช้ ยกเลิกการกำหนดสีเองรายหน้า'),
  BULLET('แก้พื้นหลังสีเข้มที่ถูกบังคับไว้ในโครงหน้าแดชบอร์ด ซึ่งเป็นสาเหตุที่ทำให้ทุกหน้าเป็นธีมมืด'),
  BULLET('ปรับหน้าแดชบอร์ด 8 หน้า และหน้าสาธารณะทั้งหมดให้ใช้ระบบสีใหม่'),
  BULLET('ตัวเลขทุกจุดใช้ตัวเลขความกว้างคงที่เพื่อให้หลักตรงกันเมื่ออยู่ในตาราง'),
  BULLET('ใช้โลโก้บริษัทในแถบนำทาง หน้าเข้าสู่ระบบ และส่วนหัวหน้าสาธารณะ'),
)

children.push(H('2.2 การชำระข้อมูลกิจกรรมที่ซ้ำซ้อน', HeadingLevel.HEADING_2))
children.push(P(
  'ทะเบียน RoPA เดิมมี 588 รายการ ตรวจพบว่าสคริปต์นำเข้าข้อมูลเดิมจัดกลุ่มโดยรวมเลขที่เอกสารอ้างอิงเข้าไปด้วย ' +
  'เมื่อกิจกรรมเดียวกันปรากฏในหลายเอกสาร ระบบจึงสร้างรายการแยกกันทุกครั้ง ทำให้กิจกรรมเดียวถูกแตกเป็นหลายสิบรายการ ' +
  'โดยแต่ละรายการเก็บประเภทข้อมูลเพียงชนิดเดียว'))
children.push(P('แก้ไขด้วยการรวมรายการสองรอบ โดยยึดหลักทางกฎหมายว่าฐานกฎหมายที่ต่างกันคือคนละรายการ ห้ามรวมเข้าด้วยกัน'))
children.push(table([1300, 3900, 1600, 1600],
  ['รอบ', 'เกณฑ์การรวม', 'ก่อน', 'หลัง'],
  [
    ['รอบที่ 1', 'แผนก + ชื่อกิจกรรม + วัตถุประสงค์ + ฐานกฎหมาย — รวมประเภทข้อมูล', '588', '387'],
    ['รอบที่ 2', 'แผนก + ชื่อกิจกรรม + ฐานกฎหมาย — รวมวัตถุประสงค์', '387', '303'],
  ], { align: [null, null, R, R] }))
children.push(P(
  'ผลคือลดลงร้อยละ 48.5 โดยไม่สูญเสียข้อมูล เพราะประเภทข้อมูล ผู้รับข้อมูล สถานที่จัดเก็บ และเลขที่เอกสาร ' +
  'ถูกนำมารวมเป็นรายการเดียวทั้งหมด และมีการตรวจสอบซ้ำว่าไม่เหลือรายการซ้ำหลังรวมเสร็จ'))

children.push(H('2.3 การเปิดให้พนักงานลงทะเบียนเข้าใช้ระบบเอง', HeadingLevel.HEADING_2))
children.push(P('พนักงานลงทะเบียนด้วยอีเมลบริษัทและตั้งรหัสผ่านเองในครั้งแรก โดยไม่ต้องรอผู้ดูแลระบบสร้างบัญชีให้'))
children.push(table([2400, 6000], null, [
  ['โดเมนที่อนุญาต', '@rbfoods.com · @rbsupply.co.th · @b-tctraining.com'],
  ['เงื่อนไขรหัสผ่าน', 'อย่างน้อย 8 ตัวอักษร เข้ารหัสด้วย bcrypt ที่ระดับความยาก 10'],
  ['สิทธิ์เริ่มต้น', 'ผู้ดู (Viewer) — DPO ปรับสิทธิ์ภายหลังผ่าน API จัดการผู้ใช้'],
  ['อายุเซสชัน', '8 ชั่วโมง'],
  ['ที่จัดเก็บ', 'Redis Cloud ผ่าน Vercel Marketplace'],
].map(r => [{ t: r[0], bold: true }, r[1]])))
children.push(P(
  'ระหว่างติดตั้งพบว่าฐานข้อมูลที่สร้างไว้เป็น Redis Cloud ซึ่งเชื่อมต่อแบบ TCP ไม่มีส่วนติดต่อแบบ REST ' +
  'ตามที่ไลบรารีเดิมต้องการ จึงเปลี่ยนไปใช้ไลบรารีที่รองรับการเชื่อมต่อแบบ TCP โดยตรง ' +
  'พร้อมกำหนดให้ใช้การเชื่อมต่อเดียวร่วมกันทุกครั้งเพื่อไม่ให้เปิดการเชื่อมต่อใหม่ทุกคำขอ ' +
  'และครอบการเรียกใช้ด้วยการดักจับข้อผิดพลาด เพื่อให้บัญชี DPO ยังเข้าระบบได้แม้ฐานข้อมูลขัดข้อง'))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 3 ฐานกฎหมาย ══
children.push(EYEBROW('LEGAL BASIS REMEDIATION'), H('3. การตรวจสอบและแก้ไขฐานกฎหมาย', HeadingLevel.HEADING_1, { before: 0 }))
children.push(P(
  'งานส่วนนี้เป็นสาระสำคัญที่สุดของการดำเนินงาน รายละเอียดฉบับเต็มอยู่ในเอกสารแยกชื่อ ' +
  '"รายงานการวิเคราะห์และแก้ไขฐานกฎหมายในบันทึกรายการกิจกรรมการประมวลผลข้อมูลส่วนบุคคล" ' +
  'ในที่นี้สรุปเฉพาะสาระสำคัญ'))

children.push(H('3.1 ข้อค้นพบ', HeadingLevel.HEADING_2))
children.push(table([700, 3300, 4400],
  ['ที่', 'ข้อค้นพบ', 'สาระสำคัญ'],
  [
    ['1', 'การเลือกฐานแบบตั้งค่าเริ่มต้น', '16 จาก 27 แผนก ใช้ฐานเดียวกันกับทุกกิจกรรมในแผนก แผนกหนึ่งมี 16 กิจกรรมต่างกันแต่ฐานเหมือนกันหมด ซึ่งเป็นรูปแบบของการกรอกทั้งคอลัมน์'],
    ['2', 'ใช้ฐานที่บริษัทเอกชนใช้ไม่ได้', 'ม.24(4) ภารกิจเพื่อประโยชน์สาธารณะหรือการใช้อำนาจรัฐ ถูกใช้ 16 กิจกรรม'],
    ['3', 'อ้างเลขมาตราผิด', 'ความยินยอมถูกอ้างเป็น ม.24(1) ทั้งที่อยู่ใน ม.19 และการป้องกันอันตรายต่อชีวิตถูกอ้างเป็น ม.24(4) แทน ม.24(2)'],
    ['4', 'ใช้ฐานสัญญาเกินขอบเขต', 'งานควบคุมภายในที่เจ้าของข้อมูลมิได้เป็นคู่สัญญาถูกจัดเป็น ม.24(3) ทำให้เจ้าของข้อมูลเสียสิทธิคัดค้านตาม ม.32'],
  ], { align: [C, null, null] }))

children.push(H('3.2 ผลการแก้ไข', HeadingLevel.HEADING_2))
const ORDER = ['ม.24(1)', 'ม.24(2)', 'ม.24(3)', 'ม.24(4)', 'ม.24(5)', 'ม.24(6)']
const NAME = {
  'ม.24(1)': 'จดหมายเหตุ / วิจัย / สถิติ',
  'ม.24(2)': 'ป้องกันอันตรายต่อชีวิต',
  'ม.24(3)': 'ปฏิบัติตามสัญญา',
  'ม.24(4)': 'ภารกิจรัฐ (เอกชนใช้ไม่ได้)',
  'ม.24(5)': 'ประโยชน์โดยชอบด้วยกฎหมาย',
  'ม.24(6)': 'ปฏิบัติตามกฎหมาย',
}
children.push(table([1300, 3300, 1200, 1200, 1400],
  ['มาตรา', 'สาระสำคัญ', 'ก่อน', 'หลัง', 'เปลี่ยน'],
  ORDER.map(s => {
    const b = distB[s] || 0, a = distA[s] || 0, d = a - b
    return [s, NAME[s], String(b), String(a),
      { t: d === 0 ? '—' : (d > 0 ? `+${d}` : String(d)), bold: d !== 0, color: d > 0 ? GREEN : (d < 0 ? ACCENT : MUTED) }]
  }), { align: [null, null, R, R, R] }))
children.push(P(`แก้ไขรวม ${review.length} กิจกรรม คิดเป็นร้อยละ ${((review.length / N) * 100).toFixed(1)} ของทะเบียนทั้งหมด`))

children.push(H('3.3 การแก้ไขที่ต้นเหตุ', HeadingLevel.HEADING_2))
children.push(P(
  'สาเหตุรากมิได้อยู่ที่ผู้กรอกข้อมูล แต่อยู่ที่ระบบเองซึ่งนิยามความหมายของฐานกฎหมายไว้ไม่ตรงกันถึง 5 จุด ' +
  'แต่ละหน้าจอจึงแสดงความหมายของมาตราเดียวกันแตกต่างกัน และแบบฟอร์มบันทึกกิจกรรมใหม่ก็ใช้ป้ายที่ผิด ' +
  'ทำให้ข้อมูลที่บันทึกใหม่จะผิดซ้ำอย่างต่อเนื่อง'))
children.push(table([2700, 5700],
  ['จุดที่แก้', 'การดำเนินการ'],
  [
    ['แหล่งอ้างอิงกลาง', 'จัดทำไฟล์นิยามฐานกฎหมายเพียงแหล่งเดียว ครอบคลุม ม.19 ม.24(1)–(6) และ ม.26 พร้อมข้อความตามตัวบท'],
    ['แบบฟอร์มบันทึกกิจกรรม', 'ตัด ม.24(4) ออกจากตัวเลือก และแก้การแนะนำอัตโนมัติให้ระบุความยินยอมเป็น ม.19'],
    ['หน้านโยบายความเป็นส่วนตัว', 'ยกเลิกการนิยามป้ายชื่อฐานกฎหมายเองในแต่ละหน้า'],
    ['หน้าคู่มือการใช้งาน', 'จัดทำตารางฐานกฎหมายใหม่ตามตัวบท พร้อมกำกับข้อที่บริษัทเอกชนใช้ไม่ได้'],
    ['หน้ารายงาน', 'กราฟการกระจายฐานเดิมเป็นตัวเลขตายตัวที่ไม่ตรงกับข้อมูลจริง เปลี่ยนเป็นคำนวณจากฐานข้อมูลตามเวลาจริง'],
    ['หน้าแรกสาธารณะ', 'สถิติจำนวนฐานกฎหมายเปลี่ยนจากค่าคงที่เป็นการนับจากข้อมูลจริง'],
  ]))

children.push(H('3.4 การแก้ไขเลขมาตราสิทธิของเจ้าของข้อมูล', HeadingLevel.HEADING_2))
children.push(P(
  'ระหว่างทดสอบการประเมินด้วยปัญญาประดิษฐ์ พบว่าเลขมาตราสิทธิของเจ้าของข้อมูลในระบบคลาดเคลื่อนทั้งชุด ' +
  'โดยเลื่อนไปหนึ่งมาตรา เช่น ระบบระบุว่า ม.30 คือสิทธิรับทราบ และ ม.36 คือสิทธิแก้ไข ซึ่งไม่ตรงตามตัวบท'))
children.push(table([1300, 3400, 3700],
  ['มาตรา', 'สิทธิที่ถูกต้อง', 'ระบบเดิมระบุผิดเป็น'],
  [
    ['ม.23', 'สิทธิได้รับแจ้ง', 'ไม่ปรากฏในระบบ ถูกนำไปใส่ที่ ม.30'],
    ['ม.30', 'สิทธิขอเข้าถึงและขอรับสำเนา', 'สิทธิรับทราบ'],
    ['ม.31', 'สิทธิขอให้โอนย้ายข้อมูล', 'สิทธิเข้าถึง'],
    ['ม.32', 'สิทธิคัดค้าน', 'สิทธิโอนย้าย'],
    ['ม.33', 'สิทธิขอให้ลบหรือทำลาย', 'สิทธิคัดค้าน'],
    ['ม.34', 'สิทธิขอให้ระงับการใช้', 'สิทธิลบ/ทำลาย'],
    ['ม.35', 'สิทธิขอให้แก้ไขข้อมูล', 'สิทธิระงับ'],
    ['ม.73', 'สิทธิร้องเรียนต่อคณะกรรมการ', 'ไม่ปรากฏในระบบ'],
  ]))
children.push(P(
  'แก้ไขโดยรวมรายการสิทธิไว้ในแหล่งอ้างอิงกลางเดียวกับฐานกฎหมาย แล้วให้หน้าแรกสาธารณะ หน้าทะเบียน RoPA ' +
  'หน้านโยบายความเป็นส่วนตัว หน้าจัดการคำร้องสิทธิ และหน้าคู่มือ อ้างอิงจากแหล่งเดียว ' +
  'รวมถึงกำหนดรายการที่ถูกต้องไว้ในคำสั่งของปัญญาประดิษฐ์ด้วย'))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 4 ความสามารถใหม่ ══
children.push(EYEBROW('NEW CAPABILITIES'), H('4. ความสามารถใหม่ของระบบ', HeadingLevel.HEADING_1, { before: 0 }))

children.push(H('4.1 หน้าทบทวนการแก้ไขฐานกฎหมายสำหรับ DPO', HeadingLevel.HEADING_2))
children.push(P('เนื่องจากการแก้ไขฐานกฎหมายดำเนินการด้วยกติกาอัตโนมัติ จึงต้องมีเครื่องมือให้ DPO ทบทวนและอนุมัติทีละรายการก่อนถือเป็นฉบับทางการ'))
children.push(
  BULLET(`แสดงรายการที่ถูกแก้ไขทั้ง ${review.length} รายการ พร้อมข้อมูลประกอบการตัดสินใจครบถ้วน`),
  BULLET('กรองได้ 5 แบบ ได้แก่ รอทบทวน กระทบสิทธิ ม.32 อนุมัติแล้ว ขอย้อนกลับ และทั้งหมด รวมถึงกรองรายแผนก'),
  BULLET('รายการที่ย้ายจากฐานสัญญาเป็นฐานประโยชน์โดยชอบมีเครื่องหมายและคำเตือนกำกับ เพราะกระทบสิทธิคัดค้าน'),
  BULLET('บันทึกผลการทบทวนพร้อมเหตุผล ชื่อผู้ทบทวน และเวลาที่ทบทวน'),
  BULLET('ส่งออกรายการที่ขอย้อนกลับเป็นไฟล์ตารางเพื่อส่งให้ผู้ดูแลระบบปรับฐานข้อมูลกลาง'),
)
children.push(P(
  'ข้อจำกัดที่ต้องทราบ: การกดขอย้อนกลับเป็นการบันทึกการตัดสินใจเท่านั้น ยังไม่เปลี่ยนข้อมูลในทะเบียน RoPA ทันที ' +
  'ต้องส่งออกไฟล์ให้ผู้ดูแลระบบนำไปปรับฐานข้อมูลกลางอีกขั้นหนึ่ง', { bold: true }))

children.push(H('4.2 การประเมินกิจกรรมจากเอกสารด้วยปัญญาประดิษฐ์', HeadingLevel.HEADING_2))
children.push(P(
  'ผู้ใช้อัปโหลดเอกสารกระบวนการ ระเบียบปฏิบัติ แบบฟอร์ม หรือผังงาน หรือกรอกรายละเอียดกระบวนการเอง ' +
  'ระบบจะอ่านแล้วประเมินว่ามีการประมวลผลข้อมูลส่วนบุคคลอะไรบ้าง พร้อมร่างรายการสำหรับบันทึกลงทะเบียน RoPA'))
children.push(table([2400, 6000], null, [
  ['รูปแบบที่รองรับ', 'PDF · Word · ข้อความ · ตาราง · รูปภาพ — สูงสุด 5 ไฟล์ ไฟล์ละไม่เกิน 12 เมกะไบต์'],
  ['ใช้ร่วมกันได้', 'อัปโหลดเอกสารและกรอกรายละเอียดเองพร้อมกันได้ในคำขอเดียว'],
  ['ผลลัพธ์ที่ได้', 'ร่าง RoPA ครบทุกช่อง · ฐาน ม.24 พร้อมกฎหมายอ้างอิง · ฐาน ม.26 กรณีข้อมูลอ่อนไหว · การโอนข้อมูลไปต่างประเทศตาม ม.28 · ความจำเป็นในการทำ DPIA · สิทธิที่เจ้าของข้อมูลใช้ได้'],
  ['ความโปร่งใส', 'ระบุข้อมูลที่เอกสารยังขาด และข้อสันนิษฐานที่ใช้ แยกให้เห็นชัดทุกกิจกรรม'],
  ['การนำไปใช้ต่อ', 'ส่งออกเป็นไฟล์ตารางเพื่อนำเข้าทะเบียน RoPA'],
].map(r => [{ t: r[0], bold: true }, r[1]])))
children.push(P('กติกาทางกฎหมายที่ฝังไว้ในระบบเพื่อป้องกันข้อผิดพลาดซ้ำ', { bold: true }))
children.push(
  BULLET('ห้ามเลือก ม.24(4) เด็ดขาด เนื่องจากบริษัทเป็นเอกชน'),
  BULLET('ม.24(3) ใช้ได้เฉพาะเมื่อเจ้าของข้อมูลเป็นคู่สัญญาโดยตรง งานตรวจสอบภายในต่อพนักงานให้ใช้ ม.24(5)'),
  BULLET('ม.24(6) ต้องระบุตัวบทกฎหมายที่บังคับได้จริง หากระบุไม่ได้ห้ามใช้ฐานนี้'),
  BULLET('ข้อมูลอ่อนไหวต้องมีฐาน ม.26 ประกอบเสมอ จะอ้าง ม.24 เพียงลำพังไม่ได้'),
  BULLET('การฝึกซ้อมแผนฉุกเฉินเป็นหน้าที่ตามกฎกระทรวง ไม่ใช่ ม.24(2)'),
)
children.push(P(
  'ผลการทดสอบด้วยกระบวนการตรวจสุขภาพพนักงานตามปัจจัยเสี่ยง ระบบแยกออกเป็น 2 กิจกรรม เลือกฐาน ม.24(6) ' +
  'พร้อมอ้างกฎหมายความปลอดภัยและอาชีวอนามัย ระบุฐาน ม.26(5) สำหรับข้อมูลสุขภาพ ตรวจพบการโอนข้อมูล ' +
  'ไปต่างประเทศจากการใช้ Google Drive พร้อมแนะนำให้ตรวจสอบข้อสัญญามาตรฐานและตั้งค่าภูมิภาคจัดเก็บข้อมูล ' +
  'และสรุปว่าควรจัดทำ DPIA'))

children.push(H('4.3 หน้าสาธารณะสำหรับเจ้าของข้อมูล', HeadingLevel.HEADING_2))
children.push(
  BULLET('หน้าแรกมีรายการเลือกประเภทเจ้าของข้อมูล 6 ประเภท กดแล้วดูนโยบายความเป็นส่วนตัวของตนได้ทันทีโดยไม่ต้องลงทะเบียน'),
  BULLET(`แสดงทะเบียนกิจกรรมการประมวลผลครบ ${deptCount} แผนก ${N} กิจกรรม บนหน้าแรกโดยตรง คลิกชื่อแผนกเพื่อดูรายละเอียด`),
  BULLET('ทำงานได้แม้ปิดจาวาสคริปต์ เนื่องจากใช้แบบฟอร์มมาตรฐานของเว็บ'),
  BULLET('แสดงสิทธิของเจ้าของข้อมูลพร้อมเลขมาตราที่ถูกต้องและช่องทางติดต่อ DPO'),
)

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 5 เอกสาร ══
children.push(EYEBROW('DELIVERABLES'), H('5. เอกสารและผลงานที่ส่งมอบ', HeadingLevel.HEADING_1, { before: 0 }))
children.push(table([3400, 1500, 3500],
  ['รายการ', 'ประเภท', 'สาระสำคัญ'],
  [
    ['รายงานการวิเคราะห์และแก้ไขฐานกฎหมาย', 'Word 19 หน้า', `ผลวิเคราะห์ วิธีการ และภาคผนวกรายการแก้ไขครบ ${review.length} รายการ`],
    ['แบบประเมินประโยชน์โดยชอบด้วยกฎหมาย', 'Word', `แบบฟอร์ม LIA ${liaCount} ชุด ดึงข้อมูลจาก RoPA มาให้แล้ว`],
    ['รายงานการดำเนินงาน', 'Word', 'เอกสารฉบับนี้'],
    ['รายการแก้ไขฐานกฎหมาย', 'ตาราง CSV', 'ใช้ตรวจสอบย้อนกลับรายรายการ ระบุกติกาที่ใช้'],
    ['ทะเบียน RoPA ฉบับชำระแล้ว', 'ข้อมูลในระบบ', `${N} กิจกรรม พร้อมสำรองฉบับก่อนแก้ไข`],
    ['ระบบ PDPA Manager', 'เว็บแอปพลิเคชัน', 'ขึ้นใช้งานจริงแล้วที่ pdpa-pwa.vercel.app'],
  ]))

children.push(H('โครงสร้างเมนูของระบบ', HeadingLevel.HEADING_2))
children.push(table([2400, 1300, 4700],
  ['เมนู', 'มาตรา', 'หน้าที่'],
  [
    ['RoPA', 'ม.39', 'ทะเบียนกิจกรรมการประมวลผล จำแนกตามแผนก'],
    ['OCR Scanner', '—', 'อ่านเอกสารด้วยการรู้จำอักขระ'],
    ['ประเมินจากเอกสาร', 'AI', 'อัปโหลดหรือกรอกกระบวนการเพื่อให้ระบบร่าง RoPA ให้'],
    ['ความยินยอม', 'ม.19', 'จัดการความยินยอม'],
    ['Data Breach', 'ม.37', 'บันทึกและแจ้งเหตุละเมิดข้อมูล'],
    ['สิทธิเจ้าของข้อมูล', 'ม.30', 'รับและจัดการคำร้องใช้สิทธิ'],
    ['Privacy Notice', 'ม.23', 'จัดทำประกาศความเป็นส่วนตัว'],
    ['รายงาน', '—', 'ภาพรวมการปฏิบัติตามกฎหมาย'],
    ['ทบทวนฐานกฎหมาย', 'ม.24', 'ทบทวนและอนุมัติการแก้ไขฐานกฎหมายรายรายการ'],
    ['ทะเบียนกฎหมาย', '—', 'รวบรวมกฎหมายที่เกี่ยวข้อง'],
    ['คู่มือการใช้งาน', '—', 'คู่มือและตารางอ้างอิงฐานกฎหมาย'],
  ]))

// ══ 6 ข้อจำกัด ══
children.push(EYEBROW('LIMITATIONS'), H('6. ข้อจำกัดและความเสี่ยงที่คงเหลือ', HeadingLevel.HEADING_1))
children.push(
  BULLET(`การแก้ไขฐานกฎหมาย ${review.length} รายการยังไม่ผ่านการทบทวนโดย DPO ข้อมูลในระบบจึงยังเป็นฉบับร่าง ไม่ควรใช้อ้างอิงต่อหน่วยงานกำกับจนกว่าจะทบทวนครบ`),
  BULLET('การจัดประเภทฐานกฎหมายใช้กติกาคำสำคัญประกอบกับประเภทเจ้าของข้อมูล มิใช่การอ่านทีละรายการโดยผู้เชี่ยวชาญกฎหมาย ระหว่างตรวจสอบพบกติกาทำงานคลาดเคลื่อน 2 จุดและได้แก้ไขแล้ว แต่ในรายการที่มิได้สุ่มตรวจอาจยังมีความคลาดเคลื่อนเหลืออยู่'),
  BULLET(`กิจกรรมที่ใช้ฐาน ม.24(5) จำนวน ${liaCount} รายการยังไม่มีเอกสาร LIA ซึ่งเป็นเงื่อนไขบังคับตามกฎหมาย แบบฟอร์มจัดเตรียมไว้แล้วแต่ยังไม่ได้กรอก`),
  BULLET('ผลการประเมินจากปัญญาประดิษฐ์เป็นข้อเสนอจากการอ่านเอกสารเท่านั้น ต้องผ่านการตรวจสอบของ DPO ก่อนบันทึกลงทะเบียนจริงเสมอ'),
  BULLET('ประกาศความเป็นส่วนตัวที่เผยแพร่อยู่ยังอ้างอิงฐานกฎหมายชุดเดิมบางส่วน ต้องปรับปรุงหลังการทบทวนเสร็จสิ้น'),
  BULLET('ยังไม่มีการตรวจสอบการโอนข้อมูลไปต่างประเทศตาม ม.28 ย้อนหลังกับกิจกรรมเดิมทั้งหมดในทะเบียน ทำเฉพาะกิจกรรมที่ประเมินใหม่ผ่านเครื่องมือ'),
)

// ══ 7 ข้อเสนอ ══
children.push(EYEBROW('NEXT STEPS'), H('7. ข้อเสนอเพื่อดำเนินการต่อ', HeadingLevel.HEADING_1))
children.push(table([700, 4100, 1600, 2000],
  ['ที่', 'รายการ', 'ผู้รับผิดชอบ', 'ความเร่งด่วน'],
  [
    ['1', `ทบทวนและอนุมัติการแก้ไขฐานกฎหมาย ${review.length} รายการผ่านหน้าทบทวนในระบบ โดยเริ่มจากรายการที่กระทบสิทธิ ม.32 ก่อน`, 'DPO', { t: 'สูง', bold: true, color: ACCENT }],
    ['2', `จัดทำเอกสาร LIA ${liaCount} ชุดตามแบบฟอร์มที่จัดเตรียมไว้`, 'หัวหน้าแผนก / DPO', { t: 'สูง', bold: true, color: ACCENT }],
    ['3', 'ตรวจสอบการโอนข้อมูลไปต่างประเทศตาม ม.28 ย้อนหลังกับกิจกรรมเดิมทั้งหมด โดยเฉพาะที่ใช้บริการคลาวด์', 'DPO / IT', { t: 'สูง', bold: true, color: ACCENT }],
    ['4', 'ปรับปรุงประกาศความเป็นส่วนตัวให้สอดคล้องกับฐานกฎหมายที่แก้ไขแล้ว', 'DPO', 'กลาง'],
    ['5', 'จัดอบรมหัวหน้าแผนกเรื่องการเลือกฐานกฎหมายรายกิจกรรม โดยใช้แผนกความปลอดภัยเป็นกรณีตัวอย่าง', 'DPO / HR', 'กลาง'],
    ['6', 'กำหนดสิทธิ์ผู้ใช้ในระบบให้ตรงตามหน้าที่ หลังพนักงานทยอยลงทะเบียนเข้าใช้งาน', 'DPO', 'กลาง'],
    ['7', 'กำหนดให้ทบทวนการกระจายฐานกฎหมายทุกครึ่งปี โดยติดตามค่า HHI และจำนวนแผนกที่ใช้ฐานเดียว', 'DPO', 'ต่ำ'],
  ], { align: [C, null, null, null] }))

children.push(new Paragraph({ spacing: { before: 500 }, children: [] }))
children.push(table([2800, 2800, 2800],
  ['ผู้จัดทำ', 'ผู้ทบทวน', 'ผู้อนุมัติ'],
  [
    [['', '', 'ลงชื่อ ..........................'], ['', '', 'ลงชื่อ ..........................'], ['', '', 'ลงชื่อ ..........................']],
    ['ชื่อ / วันที่ ..................', 'ชื่อ / วันที่ ..................', 'ชื่อ / วันที่ ..................'],
  ]))

// ══ เอกสาร ══
const doc = new Document({
  creator: 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล — R&B Food Supply PCL',
  title: 'รายงานการดำเนินงานระบบบริหารจัดการ PDPA',
  description: 'สรุปการปรับปรุงระบบ การชำระข้อมูล และการแก้ไขความถูกต้องทางกฎหมายของระบบ PDPA Manager',
  numbering: {
    config: [{
      reference: 'dash',
      levels: [{
        level: 0, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 360, hanging: 200 } } },
      }],
    }],
  },
  styles: { default: { document: { run: { font: FONT, size: 20, color: INK } } } },
  sections: [{
    properties: { page: { margin: { top: 1130, bottom: 1130, left: 1130, right: 1130 } } },
    headers: {
      default: new Header({ children: [new Paragraph({
        alignment: AlignmentType.RIGHT,
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE } },
        children: [new TextRun({ text: 'R&B Food Supply PCL — รายงานการดำเนินงาน PDPA Manager', font: FONT, size: 15, color: MUTED })],
      })] }),
    },
    footers: {
      default: new Footer({ children: [new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [
          new TextRun({ text: 'หน้า ', font: FONT, size: 15, color: MUTED }),
          new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 15, color: MUTED }),
          new TextRun({ text: ' / ', font: FONT, size: 15, color: MUTED }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 15, color: MUTED }),
        ],
      })] }),
    },
    children,
  }],
})

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(OUT, buf)
  console.log('OK ->', OUT, (buf.length / 1024).toFixed(0) + ' KB')
  console.log(`N=${N} depts=${deptCount} changes=${review.length} lia=${liaCount}`)
})
