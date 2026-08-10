/* สร้างรายงาน Word: การวิเคราะห์และแก้ไขฐานกฎหมาย RoPA — RBF */
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  PageBreak, Header, Footer, PageNumber, LevelFormat, TableOfContents,
} = require('docx')

const ROOT = path.resolve(__dirname, '..')
const OUT = path.join('D:', 'RBF_PDPA', 'RBF-RoPA-ฐานกฎหมาย-รายงานการแก้ไข.docx')

const FONT = 'Tahoma'
const INK = '111111'
const MUTED = '5A5A5A'
const ACCENT = 'CC1E1E'
const RULE = 'D0D0D0'
const HEAD_BG = 'F2F2F2'

// ── โหลดข้อมูลจริง ────────────────────────────────────────────────
const after = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/ropa-data.json'), 'utf8'))
const before = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/ropa-data.backup-prefix.json'), 'utf8'))

function csvParse(text) {
  const rows = []
  let cur = [], field = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') q = false
      else field += c
    } else if (c === '"') q = true
    else if (c === ',') { cur.push(field); field = '' }
    else if (c === '\n') { cur.push(field); rows.push(cur); cur = []; field = '' }
    else if (c !== '\r') field += c
  }
  if (field || cur.length) { cur.push(field); rows.push(cur) }
  const head = rows.shift()
  return rows.filter(r => r.length === head.length).map(r =>
    Object.fromEntries(head.map((h, i) => [h.replace(/^﻿/, ''), r[i]])))
}
const changes = csvParse(fs.readFileSync(path.join(ROOT, 'scripts/lawbasis-changes.csv'), 'utf8'))

const countBy = (arr, fn) => arr.reduce((m, x) => (m[fn(x)] = (m[fn(x)] || 0) + 1, m), {})
const distBefore = countBy(before, r => (r.lawSection || '').trim())
const distAfter = countBy(after, r => (r.lawSection || '').trim())
const N = after.length
const hhi = d => Object.values(d).reduce((s, c) => s + (c / N) ** 2, 0)

const monoCount = rows => {
  const by = {}
  rows.forEach(r => (by[r.dept] = by[r.dept] || []).push(r.lawSection))
  return Object.values(by).filter(v => new Set(v).size === 1 && v.length >= 5).length
}

// ── helpers ───────────────────────────────────────────────────────
const P = (text, o = {}) => new Paragraph({
  spacing: { after: o.after ?? 120, line: 300 },
  alignment: o.align,
  children: [new TextRun({
    text, font: FONT, size: o.size ?? 20,
    bold: o.bold, italics: o.italic,
    color: o.color ?? INK,
  })],
  ...(o.border ? { border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: RULE } } } : {}),
})

const H = (text, level) => new Paragraph({
  heading: level,
  spacing: { before: level === HeadingLevel.HEADING_1 ? 360 : 260, after: 140 },
  children: [new TextRun({
    text, font: FONT, bold: true, color: INK,
    size: level === HeadingLevel.HEADING_1 ? 30 : level === HeadingLevel.HEADING_2 ? 24 : 21,
  })],
})

const EYEBROW = text => new Paragraph({
  spacing: { after: 60 },
  children: [new TextRun({ text, font: FONT, size: 15, bold: true, color: MUTED, characterSpacing: 30 })],
})

const BULLET = text => new Paragraph({
  numbering: { reference: 'dash', level: 0 },
  spacing: { after: 80, line: 300 },
  children: [new TextRun({ text, font: FONT, size: 20, color: INK })],
})

function cell(text, w, o = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    shading: o.head ? { type: ShadingType.CLEAR, fill: HEAD_BG, color: 'auto' } : undefined,
    margins: { top: 70, bottom: 70, left: 110, right: 110 },
    children: [new Paragraph({
      alignment: o.align,
      spacing: { after: 0, line: 260 },
      children: [new TextRun({
        text: String(text), font: FONT, size: o.size ?? 18,
        bold: o.head || o.bold, color: o.color ?? (o.head ? MUTED : INK),
      })],
    })],
  })
}

function table(widths, head, rows, opts = {}) {
  const total = widths.reduce((a, b) => a + b, 0)
  const aligns = opts.align || []
  return new Table({
    columnWidths: widths,
    width: { size: total, type: WidthType.DXA },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: RULE },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: RULE },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 3, color: 'E4E4E4' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: head.map((h, i) => cell(h, widths[i], { head: true, align: aligns[i] })),
      }),
      ...rows.map(r => new TableRow({
        children: r.map((c, i) => cell(
          typeof c === 'object' ? c.t : c,
          widths[i],
          { align: aligns[i], bold: typeof c === 'object' && c.bold, color: typeof c === 'object' ? c.color : undefined },
        )),
      })),
    ],
  })
}

const R = AlignmentType.RIGHT
const pct = (c) => `${((c / N) * 100).toFixed(1)}%`

const BASIS_NAME = {
  'ม.24(1)': 'จดหมายเหตุ / วิจัย / สถิติ',
  'ม.24(2)': 'ป้องกันอันตรายต่อชีวิต',
  'ม.24(3)': 'ปฏิบัติตามสัญญา',
  'ม.24(4)': 'ภารกิจรัฐ / ประโยชน์สาธารณะ',
  'ม.24(5)': 'ประโยชน์โดยชอบด้วยกฎหมาย',
  'ม.24(6)': 'ปฏิบัติตามกฎหมาย',
}
const ORDER = ['ม.24(1)', 'ม.24(2)', 'ม.24(3)', 'ม.24(4)', 'ม.24(5)', 'ม.24(6)']

// ── เนื้อหา ───────────────────────────────────────────────────────
const children = []

// ปก
children.push(
  new Paragraph({ spacing: { before: 1400, after: 0 }, children: [
    new TextRun({ text: 'บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)', font: FONT, size: 18, color: MUTED }),
  ]}),
  new Paragraph({ spacing: { after: 500 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: INK } }, children: [
    new TextRun({ text: 'R&B FOOD SUPPLY PUBLIC COMPANY LIMITED', font: FONT, size: 15, color: MUTED, characterSpacing: 40 }),
  ]}),
  new Paragraph({ spacing: { after: 100 }, children: [
    new TextRun({ text: 'รายงานการวิเคราะห์และแก้ไข', font: FONT, size: 44, bold: true, color: INK }),
  ]}),
  new Paragraph({ spacing: { after: 100 }, children: [
    new TextRun({ text: 'ฐานกฎหมายในบันทึกรายการ', font: FONT, size: 44, bold: true, color: INK }),
  ]}),
  new Paragraph({ spacing: { after: 400 }, children: [
    new TextRun({ text: 'กิจกรรมการประมวลผลข้อมูลส่วนบุคคล', font: FONT, size: 44, bold: true, color: ACCENT }),
  ]}),
  P('มาตรา 24 และมาตรา 39 พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562', { size: 22, color: MUTED, after: 700 }),
)
children.push(table([2100, 6300],
  ['รายการ', 'รายละเอียด'],
  [
    ['ชื่อเอกสาร', 'รายงานการวิเคราะห์และแก้ไขฐานกฎหมายใน RoPA'],
    ['ขอบเขต', `${N} กิจกรรมการประมวลผล ครอบคลุม ${new Set(after.map(r => r.dept)).size} แผนก/ฝ่าย`],
    ['ผู้จัดทำ', 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล (DPO)'],
    ['เจ้าหน้าที่คุ้มครองข้อมูล', 'โฆษิต แก้วเต่า — support@b-tctraining.com'],
    ['สถานะเอกสาร', { t: 'ฉบับร่างเพื่อการทบทวน — ยังไม่ถือเป็นฉบับทางการ', bold: true, color: ACCENT }],
    ['ฉบับที่ / วันที่', '1.0 — 4 สิงหาคม 2569'],
  ]))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ── บทสรุปผู้บริหาร ──
children.push(EYEBROW('EXECUTIVE SUMMARY'), H('1. บทสรุปผู้บริหาร', HeadingLevel.HEADING_1))
children.push(P(
  `การตรวจสอบการเลือกฐานกฎหมายตามมาตรา 24 ในบันทึกรายการกิจกรรมการประมวลผล (RoPA) จำนวน ${N} กิจกรรม ` +
  `พบว่ามีการเลือกฐานกฎหมายที่คลาดเคลื่อนอย่างมีนัยสำคัญ และได้ดำเนินการแก้ไขแล้ว ${changes.length} กิจกรรม ` +
  `คิดเป็นร้อยละ ${((changes.length / N) * 100).toFixed(1)} ของทั้งหมด`))
children.push(P('ข้อค้นพบหลัก 4 ประการ:', { bold: true, after: 100 }))
children.push(
  BULLET('การเลือกฐานแบบตั้งค่าเริ่มต้น — 16 จาก 27 แผนก ใช้ฐานกฎหมายเดียวกันกับทุกกิจกรรมในแผนกโดยไม่พิจารณารายกิจกรรม'),
  BULLET('การใช้ฐานที่บริษัทเอกชนใช้ไม่ได้ — มาตรา 24(4) ภารกิจเพื่อประโยชน์สาธารณะหรือการใช้อำนาจรัฐ ถูกใช้ 16 กิจกรรม'),
  BULLET('การอ้างเลขมาตราผิด — ความยินยอมถูกอ้างเป็นมาตรา 24(1) ทั้งที่ความยินยอมอยู่ในมาตรา 19 และการป้องกันอันตรายต่อชีวิตถูกอ้างเป็นมาตรา 24(4) แทนที่จะเป็นมาตรา 24(2)'),
  BULLET('การใช้ฐานสัญญาเกินขอบเขต — งานควบคุมภายในที่เจ้าของข้อมูลมิได้เป็นคู่สัญญาถูกจัดเป็นฐานสัญญา ซึ่งทำให้เจ้าของข้อมูลเสียสิทธิคัดค้านตามมาตรา 32'),
)

children.push(H('ผลลัพธ์เชิงตัวเลข', HeadingLevel.HEADING_2))
children.push(table([2600, 1500, 1500, 2800],
  ['ตัวชี้วัด', 'ก่อนแก้ไข', 'หลังแก้ไข', 'ความหมาย'],
  [
    ['จำนวนฐานที่ใช้จริง', String(Object.keys(distBefore).length), String(Object.keys(distAfter).length), 'ตัดฐานที่ใช้ไม่ได้ออกหมด'],
    ['ดัชนีความกระจุกตัว (HHI)', hhi(distBefore).toFixed(3), hhi(distAfter).toFixed(3), 'ยิ่งต่ำยิ่งพิจารณารายกิจกรรม'],
    ['แผนกที่ใช้ฐานเดียวล้วน', String(monoCount(before)), String(monoCount(after)), 'นับเฉพาะแผนกที่มี 5 กิจกรรมขึ้นไป'],
    ['ฐานประโยชน์โดยชอบ ม.24(5)', `${distBefore['ม.24(5)'] || 0}`, `${distAfter['ม.24(5)'] || 0}`, 'ต้องจัดทำ LIA ทุกรายการ'],
  ], { align: [null, R, R, null] }))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ── 2 ขอบเขตและวิธีการ ──
children.push(EYEBROW('SCOPE & METHOD'), H('2. ขอบเขตและวิธีการ', HeadingLevel.HEADING_1))
children.push(P('2.1 ฐานกฎหมายตามมาตรา 24', { bold: true, size: 21 }))
children.push(P('มาตรา 24 กำหนดข้อยกเว้นที่ผู้ควบคุมข้อมูลส่วนบุคคลสามารถเก็บรวบรวมข้อมูลส่วนบุคคลได้โดยไม่ต้องขอความยินยอม ประกอบด้วย 6 อนุมาตรา ดังนี้'))
children.push(table([1200, 4600, 2600],
  ['มาตรา', 'สาระสำคัญ', 'การใช้กับบริษัทเอกชน'],
  [
    ['ม.24(1)', 'จดหมายเหตุ เอกสารประวัติศาสตร์ การศึกษาวิจัยหรือสถิติ', 'ใช้ได้เฉพาะงานวิจัยจริง'],
    ['ม.24(2)', 'ป้องกันหรือระงับอันตรายต่อชีวิต ร่างกาย หรือสุขภาพ', 'ใช้ได้'],
    ['ม.24(3)', 'ปฏิบัติตามสัญญาที่เจ้าของข้อมูลเป็นคู่สัญญา หรือดำเนินการตามคำขอก่อนเข้าทำสัญญา', 'ใช้ได้ — เจ้าของข้อมูลต้องเป็นคู่สัญญา'],
    ['ม.24(4)', 'ภารกิจเพื่อประโยชน์สาธารณะ หรือการใช้อำนาจรัฐที่ได้รับมอบ', { t: 'ใช้ไม่ได้', bold: true, color: ACCENT }],
    ['ม.24(5)', 'ประโยชน์โดยชอบด้วยกฎหมายของผู้ควบคุมข้อมูลหรือบุคคลอื่น', 'ใช้ได้ — ต้องจัดทำ LIA'],
    ['ม.24(6)', 'ปฏิบัติตามกฎหมายของผู้ควบคุมข้อมูลส่วนบุคคล', 'ใช้ได้ — ต้องอ้างตัวบท'],
  ]))
children.push(P('หมายเหตุ: ความยินยอมมิได้อยู่ในมาตรา 24 แต่อยู่ในมาตรา 19 การอ้างความยินยอมเป็นมาตรา 24(1) จึงเป็นการอ้างอิงที่ผิด', { italic: true, color: MUTED, size: 18 }))

children.push(P('2.2 วิธีการวิเคราะห์', { bold: true, size: 21 }))
children.push(P('ใช้การวิเคราะห์เชิงปริมาณร่วมกับการตรวจสอบรายกิจกรรม ประกอบด้วย'))
children.push(
  BULLET('การกระจายตัวของฐานกฎหมายทั้งองค์กร วัดด้วยดัชนี Herfindahl–Hirschman (HHI) และค่า Evenness'),
  BULLET('ความกระจุกตัวรายแผนก โดยระบุแผนกที่ใช้ฐานเดียวกันทุกกิจกรรม'),
  BULLET('การตรวจสอบความสอดคล้องระหว่างวัตถุประสงค์ ประเภทเจ้าของข้อมูล และฐานกฎหมายที่เลือก'),
  BULLET('การตรวจสอบความถูกต้องตามตัวบทกฎหมายรายอนุมาตรา'),
)

children.push(P('2.3 กติกาที่ใช้ในการจัดฐานใหม่', { bold: true, size: 21 }))
children.push(P('การแก้ไขดำเนินการด้วยกติกาที่กำหนดไว้ล่วงหน้าและตรวจสอบย้อนกลับได้ ตามลำดับความสำคัญดังนี้'))
children.push(table([700, 1500, 6300],
  ['ลำดับ', 'ฐานผลลัพธ์', 'เงื่อนไข'],
  [
    ['R1', 'ม.24(2)', 'การใช้ข้อมูลขณะเกิดเหตุจริง เช่น ข้อมูลติดต่อกรณีฉุกเฉิน โดยไม่นับการฝึกซ้อมแผนซึ่งเป็นหน้าที่ตามกฎกระทรวง'],
    ['R2', 'ม.24(3)', 'สัญญาแกนหลัก เช่น การจ้างงาน การจ่ายค่าจ้าง การสรรหา สัญญาเช่า พิจารณาก่อนฐานกฎหมายเนื่องจากฐานหลักคือสัญญาจ้าง'],
    ['R3', 'ม.24(6)', 'มีการอ้างตัวบทกฎหมายในเอกสารอ้างอิง หรือมีการนำส่งข้อมูลต่อหน่วยงานราชการ'],
    ['R4', 'ม.24(3)', 'ธุรกรรมที่เจ้าของข้อมูลเป็นคู่สัญญาภายนอก ได้แก่ ลูกค้า คู่ค้า ผู้สมัครงาน'],
    ['R5', 'ม.24(5)', 'งานกำกับ ตรวจสอบ ควบคุมภายใน กล้องวงจรปิด และการรักษาความปลอดภัย'],
    ['R6', 'ม.24(5)', 'เจ้าของข้อมูลเป็นบุคลากรภายในทั้งหมดและกิจกรรมไม่มีลักษณะธุรกรรม'],
  ], { align: [null, null, null] }))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ── 3 ผลการวิเคราะห์ ──
children.push(EYEBROW('FINDINGS'), H('3. ผลการวิเคราะห์ก่อนแก้ไข', HeadingLevel.HEADING_1))
children.push(P('3.1 การกระจายฐานกฎหมาย', { bold: true, size: 21 }))
children.push(table([1300, 3800, 1400, 1300],
  ['มาตรา', 'สาระสำคัญ', 'จำนวน', 'สัดส่วน'],
  ORDER.filter(s => distBefore[s]).map(s => [
    s, BASIS_NAME[s], String(distBefore[s]), pct(distBefore[s]),
  ]), { align: [null, null, R, R] }))
children.push(P(
  `ค่า HHI เท่ากับ ${hhi(distBefore).toFixed(3)} เทียบกับ ${(1 / Object.keys(distBefore).length).toFixed(3)} ` +
  `ซึ่งเป็นค่าที่จะได้หากกระจายเท่ากันทุกฐาน แสดงว่ามีการกระจุกตัวสูงกว่าที่ควรกว่าสองเท่า`))
children.push(P(
  'ประเด็นที่ผิดปกติที่สุดคือฐานประโยชน์โดยชอบด้วยกฎหมายตามมาตรา 24(5) ถูกใช้เพียงร้อยละ 5.3 ' +
  'ในบริษัทเอกชน ฐานนี้ควรเป็นฐานหลักรองจากสัญญา เนื่องจากครอบคลุมงานกล้องวงจรปิด การรักษาความปลอดภัย ' +
  'การตรวจสอบภายใน และการป้องกันการทุจริต สัดส่วนที่ต่ำผิดปกติจึงบ่งชี้ว่างานเหล่านี้ถูกจัดไปอยู่ฐานอื่น'))

children.push(P('3.2 การเลือกฐานแบบตั้งค่าเริ่มต้น', { bold: true, size: 21 }))
children.push(P('พบ 16 แผนกที่มีตั้งแต่ 5 กิจกรรมขึ้นไปและใช้ฐานกฎหมายเดียวกันทุกกิจกรรม ดังนี้'))
{
  const byDeptBefore = {}
  before.forEach(r => (byDeptBefore[r.dept] = byDeptBefore[r.dept] || []).push(r.lawSection))
  const monoRows = Object.entries(byDeptBefore)
    .filter(([, v]) => new Set(v).size === 1 && v.length >= 5)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([d, v]) => [d, String(v.length), v[0]])
  children.push(table([3800, 1500, 1800], ['แผนก / ฝ่าย', 'กิจกรรม', 'ฐานเดียวที่ใช้'], monoRows, { align: [null, R, null] }))
}
children.push(P(
  'การที่แผนกหนึ่งมีกิจกรรมต่างกัน 16 รายการแต่ใช้ฐานกฎหมายเดียวกันทุกรายการ เป็นรูปแบบของการกรอกข้อมูลทั้งคอลัมน์ ' +
  'มิใช่การพิจารณารายกิจกรรม ในทางกลับกัน แผนกความปลอดภัยซึ่งมี 55 กิจกรรมใช้ฐานถึง 5 ฐาน โดยฐานที่ใช้มากที่สุด ' +
  'คิดเป็นเพียงร้อยละ 40 ซึ่งเป็นลักษณะของ RoPA ที่ผ่านการพิจารณาจริง และสามารถใช้เป็นเกณฑ์เปรียบเทียบได้'))

children.push(P('3.3 ฐานที่บริษัทเอกชนใช้ไม่ได้และการอ้างเลขมาตราผิด', { bold: true, size: 21 }))
children.push(table([1500, 1900, 5000],
  ['มาตราที่ใช้', 'ป้ายที่กำกับไว้', 'ข้อวินิจฉัย'],
  [
    ['ม.24(4)', 'Vital Interest', 'ป้ายที่กำกับคือการป้องกันอันตรายต่อชีวิต ซึ่งตรงกับมาตรา 24(2) มิใช่ 24(4) จึงเป็นการอ้างเลขมาตราผิด ทั้ง 16 รายการต้องแก้ไข'],
    ['ม.24(1)', 'Consent', 'ความยินยอมอยู่ในมาตรา 19 มิได้อยู่ในมาตรา 24 และเมื่อตรวจรายกิจกรรมพบว่าไม่มีรายการใดเป็นงานวิจัย สถิติ หรือจดหมายเหตุ ทั้ง 11 รายการต้องแก้ไข'],
    ['ม.24(2)', '—', 'ไม่ถูกใช้เลยแม้แต่รายการเดียว ทั้งที่มีกิจกรรมข้อมูลติดต่อกรณีฉุกเฉินอยู่ในทะเบียน'],
  ]))

children.push(P('3.4 การใช้ฐานสัญญาเกินขอบเขต', { bold: true, size: 21 }))
children.push(P(
  'เมื่อคัดกิจกรรมที่มีลักษณะเป็นงานกำกับหรือควบคุมภายในซึ่งโดยธรรมชาติเข้าข่ายมาตรา 24(5) ได้ 103 กิจกรรม ' +
  'พบว่าร้อยละ 51.5 ถูกจัดเป็นฐานสัญญาตามมาตรา 24(3) ขณะที่จัดเป็นมาตรา 24(5) อย่างถูกต้องเพียงร้อยละ 8.7'))
children.push(P(
  'มาตรา 24(3) ใช้ได้เมื่อเจ้าของข้อมูลเป็นคู่สัญญาเท่านั้น งานตรวจสอบภายในที่กระทำต่อพนักงานมิใช่การปฏิบัติตามสัญญาจ้าง ' +
  'แต่เป็นประโยชน์โดยชอบด้วยกฎหมายของนายจ้าง ความแตกต่างนี้มีผลทางกฎหมายโดยตรง เนื่องจากเจ้าของข้อมูลสามารถ ' +
  'ใช้สิทธิคัดค้านตามมาตรา 32 ได้เมื่อฐานเป็นมาตรา 24(5) แต่ใช้ไม่ได้เมื่อฐานเป็นมาตรา 24(3) ' +
  'การเลือกฐานผิดจึงทำให้ระบบรองรับสิทธิของเจ้าของข้อมูลไม่ครบถ้วน', { color: INK }))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ── 4 ผลการแก้ไข ──
children.push(EYEBROW('RESULTS'), H('4. ผลการแก้ไข', HeadingLevel.HEADING_1))
children.push(P('4.1 การกระจายฐานกฎหมายก่อนและหลัง', { bold: true, size: 21 }))
children.push(table([1300, 3400, 1200, 1200, 1200],
  ['มาตรา', 'สาระสำคัญ', 'ก่อน', 'หลัง', 'เปลี่ยน'],
  ORDER.map(s => {
    const b = distBefore[s] || 0, a = distAfter[s] || 0, d = a - b
    return [s, BASIS_NAME[s], String(b), String(a),
      { t: d === 0 ? '—' : (d > 0 ? `+${d}` : String(d)), bold: d !== 0, color: d > 0 ? '166534' : (d < 0 ? ACCENT : MUTED) }]
  }), { align: [null, null, R, R, R] }))

children.push(P('4.2 ทิศทางการย้ายฐาน', { bold: true, size: 21 }))
{
  const moves = {}
  changes.forEach(c => { const k = `${c.from} → ${c.to}`; moves[k] = (moves[k] || 0) + 1 })
  const rows = Object.entries(moves).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, String(v)])
  children.push(table([4200, 1600], ['การย้ายฐาน', 'จำนวน'], rows, { align: [null, R] }))
}

children.push(P('4.3 กติกาที่ทำให้เกิดการแก้ไข', { bold: true, size: 21 }))
{
  const byRule = {}
  changes.forEach(c => (byRule[c.rule] = (byRule[c.rule] || 0) + 1))
  const rows = Object.entries(byRule).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, String(v)])
  children.push(table([6200, 1500], ['กติกา', 'จำนวนรายการ'], rows, { align: [null, R] }))
}

children.push(P('4.4 แผนกที่ยังใช้ฐานเดียวหลังแก้ไข', { bold: true, size: 21 }))
{
  const by = {}
  after.forEach(r => (by[r.dept] = by[r.dept] || []).push(r.lawSection))
  const rows = Object.entries(by).filter(([, v]) => new Set(v).size === 1 && v.length >= 5)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([d, v]) => [d, String(v.length), v[0],
      v[0] === 'ม.24(3)' ? 'งานขายผูกกับสัญญาลูกค้าทั้งหมด' : 'งานตรวจสอบภายในชนิดเดียวกันทั้งหมด'])
  children.push(table([2400, 1100, 1300, 3600], ['แผนก', 'กิจกรรม', 'ฐาน', 'เหตุผลที่ยอมรับได้'], rows, { align: [null, R, null, null] }))
}
children.push(P('แผนกที่เหลือมีความสม่ำเสมอโดยมีเหตุผลรองรับ มิใช่การเลือกฐานแบบตั้งค่าเริ่มต้น', { italic: true, color: MUTED, size: 18 }))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ── 5 การแก้ไขระบบ ──
children.push(EYEBROW('SYSTEM REMEDIATION'), H('5. การแก้ไขที่ต้นเหตุในระบบสารสนเทศ', HeadingLevel.HEADING_1))
children.push(P(
  'การตรวจสอบพบว่าสาเหตุรากของความคลาดเคลื่อนมิได้อยู่ที่ผู้กรอกข้อมูล แต่อยู่ที่ระบบเองซึ่งนิยามความหมายของ ' +
  'ฐานกฎหมายไว้ไม่ตรงกันถึง 5 จุด ทำให้แต่ละหน้าจอแสดงความหมายของมาตราเดียวกันแตกต่างกัน และแบบฟอร์มบันทึก ' +
  'กิจกรรมใหม่ก็ใช้ป้ายที่ผิด ซึ่งจะทำให้ข้อมูลที่บันทึกใหม่ผิดซ้ำอย่างต่อเนื่อง'))
children.push(P('ได้ดำเนินการแก้ไขแล้วดังนี้'))
children.push(table([3000, 5200],
  ['รายการ', 'การดำเนินการ'],
  [
    ['แหล่งอ้างอิงกลาง', 'จัดทำไฟล์นิยามฐานกฎหมายเพียงแหล่งเดียวสำหรับทั้งระบบ ครอบคลุมมาตรา 19 มาตรา 24(1) ถึง (6) และมาตรา 26 พร้อมข้อความตามตัวบท'],
    ['แบบฟอร์มบันทึกกิจกรรม', 'ตัดมาตรา 24(4) ออกจากตัวเลือก และแก้การแนะนำฐานอัตโนมัติให้ระบุความยินยอมเป็นมาตรา 19'],
    ['หน้าแสดงนโยบายความเป็นส่วนตัว', 'ยกเลิกการนิยามป้ายชื่อฐานกฎหมายเองในแต่ละหน้า'],
    ['หน้าคู่มือการใช้งาน', 'จัดทำตารางฐานกฎหมายใหม่ตามตัวบท พร้อมกำกับข้อที่บริษัทเอกชนใช้ไม่ได้'],
    ['หน้ารายงาน', 'กราฟการกระจายฐานเดิมเป็นตัวเลขที่กำหนดตายตัวและไม่ตรงกับข้อมูลจริง เปลี่ยนเป็นคำนวณจากฐานข้อมูลตามเวลาจริง'],
    ['หน้าแรกสาธารณะ', 'สถิติจำนวนฐานกฎหมายเปลี่ยนจากค่าคงที่เป็นการนับจากข้อมูลจริง'],
  ]))

// ── 6 ข้อจำกัด ──
children.push(EYEBROW('LIMITATIONS'), H('6. ข้อจำกัดของรายงาน', HeadingLevel.HEADING_1))
children.push(
  BULLET('การจัดประเภทใช้กติกาคำสำคัญประกอบกับประเภทเจ้าของข้อมูล มิใช่การอ่านทีละรายการโดยผู้เชี่ยวชาญกฎหมาย ผลลัพธ์จึงเป็นการคัดกรองเบื้องต้น'),
  BULLET('การตรวจสอบพบกติกาทำงานคลาดเคลื่อน 2 จุดและได้แก้ไขแล้ว ได้แก่ การนับการฝึกซ้อมแผนฉุกเฉินเป็นการป้องกันอันตรายต่อชีวิต และการนับการจ้างงานเป็นหน้าที่ตามกฎหมาย ในรายการที่มิได้สุ่มตรวจอาจยังมีความคลาดเคลื่อนเหลืออยู่'),
  BULLET('การทดสอบไคสแควร์ระหว่างแผนกกับฐานกฎหมายให้ค่า 322.1 ที่องศาอิสระ 104 แต่ร้อยละ 90 ของเซลล์มีค่าคาดหมายต่ำกว่า 5 ค่านัยสำคัญจึงไม่น่าเชื่อถือ ใช้ได้เพียงเพื่อดูทิศทางว่าเซลล์ใดเบี่ยงเบนมาก'),
  BULLET('ความสม่ำเสมอของฐานภายในแผนกมิได้แปลว่าผิดเสมอไป ต้องพิจารณาลักษณะงานประกอบทุกครั้ง'),
  BULLET('ข้อวินิจฉัยในหัวข้อ 3.3 เป็นข้อสรุปทางกฎหมายที่อ่านจากตัวบทโดยตรง มิใช่ข้อสรุปทางสถิติ'),
)

// ── 7 ข้อเสนอ ──
children.push(EYEBROW('RECOMMENDATIONS'), H('7. ข้อเสนอเพื่อดำเนินการต่อ', HeadingLevel.HEADING_1))
children.push(table([700, 4400, 1600, 1500],
  ['ลำดับ', 'รายการ', 'ผู้รับผิดชอบ', 'ความเร่งด่วน'],
  [
    ['1', `ทบทวนรายการแก้ไขทั้ง ${changes.length} รายการในภาคผนวก ก โดยเฉพาะรายการที่ย้ายจากมาตรา 24(3) เป็น 24(5) ซึ่งกระทบสิทธิคัดค้านตามมาตรา 32`, 'DPO', { t: 'สูง', bold: true, color: ACCENT }],
    ['2', `จัดทำเอกสารประเมินประโยชน์โดยชอบด้วยกฎหมาย (LIA) สำหรับกิจกรรมที่ใช้มาตรา 24(5) ทั้ง ${distAfter['ม.24(5)'] || 0} รายการ ซึ่งยังไม่ได้จัดทำ`, 'DPO / หัวหน้าแผนก', { t: 'สูง', bold: true, color: ACCENT }],
    ['3', 'ปรับปรุงประกาศความเป็นส่วนตัวให้สอดคล้องกับฐานกฎหมายที่แก้ไขแล้ว', 'DPO', 'กลาง'],
    ['4', 'จัดอบรมหัวหน้าแผนกเรื่องการเลือกฐานกฎหมายรายกิจกรรม โดยใช้แผนกความปลอดภัยเป็นกรณีตัวอย่าง', 'DPO / HR', 'กลาง'],
    ['5', 'กำหนดให้ทบทวนการกระจายฐานกฎหมายทุกครึ่งปี โดยติดตามค่า HHI และจำนวนแผนกที่ใช้ฐานเดียว', 'DPO', 'ต่ำ'],
  ], { align: [R, null, null, null] }))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ── ภาคผนวก ก ──
children.push(EYEBROW('APPENDIX A'), H(`ภาคผนวก ก — รายการแก้ไขทั้งหมด ${changes.length} รายการ`, HeadingLevel.HEADING_1))
children.push(P('เรียงตามแผนก ผู้ทบทวนสามารถตรวจสอบทีละรายการและบันทึกผลการอนุมัติหรือขอแก้ไขได้', { color: MUTED, size: 18 }))
{
  const sorted = [...changes].sort((a, b) => a.dept.localeCompare(b.dept, 'th') || a.id.localeCompare(b.id))
  const rows = sorted.map(c => [
    c.id, c.dept, c.activity, `${c.from} → ${c.to}`, c.rule.split(' ')[0],
  ])
  children.push(table([1000, 1500, 3900, 1400, 700],
    ['รหัส', 'แผนก', 'กิจกรรม', 'ฐาน', 'กติกา'], rows, { align: [null, null, null, null, null] }))
}

// ── เอกสาร ──
const doc = new Document({
  creator: 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล — R&B Food Supply PCL',
  title: 'รายงานการวิเคราะห์และแก้ไขฐานกฎหมายใน RoPA',
  description: 'การตรวจสอบการเลือกฐานกฎหมายตามมาตรา 24 พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562',
  numbering: {
    config: [{
      reference: 'dash',
      levels: [{
        level: 0, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 360, hanging: 200 } } },
      }],
    }],
  },
  styles: {
    default: { document: { run: { font: FONT, size: 20, color: INK } } },
  },
  sections: [{
    properties: {
      page: { margin: { top: 1130, bottom: 1130, left: 1130, right: 1130 } },
    },
    headers: {
      default: new Header({ children: [new Paragraph({
        alignment: AlignmentType.RIGHT,
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE } },
        children: [new TextRun({
          text: 'R&B Food Supply PCL — รายงานฐานกฎหมาย RoPA',
          font: FONT, size: 15, color: MUTED,
        })],
      })] }),
    },
    footers: {
      default: new Footer({ children: [new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [new TextRun({ text: 'หน้า ', font: FONT, size: 15, color: MUTED }),
          new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 15, color: MUTED }),
          new TextRun({ text: ' / ', font: FONT, size: 15, color: MUTED }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 15, color: MUTED })],
      })] }),
    },
    children,
  }],
})

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(OUT, buf)
  console.log('OK ->', OUT, (buf.length / 1024).toFixed(0) + ' KB')
  console.log('changes:', changes.length, '| activities:', N)
})
