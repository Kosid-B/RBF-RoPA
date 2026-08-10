/* สร้างแบบประเมินประโยชน์โดยชอบด้วยกฎหมาย (LIA) สำหรับกิจกรรมที่ใช้ ม.24(5) */
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  PageBreak, Header, Footer, PageNumber, LevelFormat,
} = require('docx')

const ROOT = path.resolve(__dirname, '..')
const OUT = path.join('D:', 'RBF_PDPA', 'RBF-LIA-แบบประเมินประโยชน์โดยชอบ.docx')

const FONT = 'Tahoma'
const INK = '111111'
const MUTED = '5A5A5A'
const ACCENT = 'CC1E1E'
const RULE = 'D0D0D0'
const HEAD_BG = 'F2F2F2'
const FILL_BG = 'FBFBFB'

const ropa = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/ropa-data.json'), 'utf8'))
const items = ropa
  .filter(r => (r.lawSection || '').trim() === 'ม.24(5)')
  .sort((a, b) => a.dept.localeCompare(b.dept, 'th') || a.id.localeCompare(b.id))

const P = (text, o = {}) => new Paragraph({
  spacing: { after: o.after ?? 110, line: 300 },
  alignment: o.align,
  children: [new TextRun({
    text, font: FONT, size: o.size ?? 20,
    bold: o.bold, italics: o.italic, color: o.color ?? INK,
  })],
})

const H = (text, level, o = {}) => new Paragraph({
  heading: level,
  spacing: { before: o.before ?? (level === HeadingLevel.HEADING_1 ? 340 : 240), after: 130 },
  children: [new TextRun({
    text, font: FONT, bold: true, color: o.color ?? INK,
    size: level === HeadingLevel.HEADING_1 ? 28 : level === HeadingLevel.HEADING_2 ? 23 : 21,
  })],
})

const EYEBROW = text => new Paragraph({
  spacing: { after: 50 },
  children: [new TextRun({ text, font: FONT, size: 15, bold: true, color: MUTED, characterSpacing: 30 })],
})

const BULLET = text => new Paragraph({
  numbering: { reference: 'dash', level: 0 },
  spacing: { after: 70, line: 290 },
  children: [new TextRun({ text, font: FONT, size: 19, color: INK })],
})

function cell(text, w, o = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    columnSpan: o.span,
    shading: o.head
      ? { type: ShadingType.CLEAR, fill: HEAD_BG, color: 'auto' }
      : (o.fill ? { type: ShadingType.CLEAR, fill: FILL_BG, color: 'auto' } : undefined),
    margins: { top: 80, bottom: 80, left: 110, right: 110 },
    children: (Array.isArray(text) ? text : [text]).map(t => new Paragraph({
      alignment: o.align,
      spacing: { after: 0, line: 270 },
      children: [new TextRun({
        text: String(t), font: FONT, size: o.size ?? 18,
        bold: o.head || o.bold, italics: o.italic,
        color: o.color ?? (o.head ? MUTED : INK),
      })],
    })),
  })
}

function table(widths, rows) {
  const total = widths.reduce((a, b) => a + b, 0)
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
    rows,
  })
}

const BLANK = '                                                                                                    '

const children = []

// ── ปก ────────────────────────────────────────────────────────────
children.push(
  new Paragraph({ spacing: { before: 1300, after: 0 }, children: [
    new TextRun({ text: 'บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)', font: FONT, size: 18, color: MUTED }),
  ]}),
  new Paragraph({ spacing: { after: 480 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: INK } }, children: [
    new TextRun({ text: 'R&B FOOD SUPPLY PUBLIC COMPANY LIMITED', font: FONT, size: 15, color: MUTED, characterSpacing: 40 }),
  ]}),
  new Paragraph({ spacing: { after: 100 }, children: [
    new TextRun({ text: 'แบบประเมินประโยชน์', font: FONT, size: 46, bold: true, color: INK }),
  ]}),
  new Paragraph({ spacing: { after: 100 }, children: [
    new TextRun({ text: 'โดยชอบด้วยกฎหมาย', font: FONT, size: 46, bold: true, color: INK }),
  ]}),
  new Paragraph({ spacing: { after: 340 }, children: [
    new TextRun({ text: 'Legitimate Interest Assessment (LIA)', font: FONT, size: 26, bold: true, color: ACCENT }),
  ]}),
  P('มาตรา 24(5) พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562', { size: 22, color: MUTED, after: 620 }),
)
children.push(table([2200, 6200], [
  new TableRow({ children: [cell('รายการ', 2200, { head: true }), cell('รายละเอียด', 6200, { head: true })] }),
  ...[
    ['ชื่อเอกสาร', 'แบบประเมินประโยชน์โดยชอบด้วยกฎหมาย (LIA)'],
    ['ขอบเขต', `${items.length} กิจกรรมการประมวลผลที่ใช้ฐานมาตรา 24(5)`],
    ['จำนวนแผนกที่เกี่ยวข้อง', `${new Set(items.map(i => i.dept)).size} แผนก/ฝ่าย`],
    ['ผู้จัดทำ', 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล (DPO)'],
    ['เจ้าหน้าที่คุ้มครองข้อมูล', 'โฆษิต แก้วเต่า — support@b-tctraining.com'],
    ['สถานะเอกสาร', 'แบบฟอร์มเปล่า รอหัวหน้าแผนกกรอกและ DPO อนุมัติ'],
    ['ฉบับที่ / วันที่', '1.0 — 4 สิงหาคม 2569'],
  ].map(([a, b]) => new TableRow({ children: [cell(a, 2200, { bold: true }), cell(b, 6200)] })),
]))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ── คำชี้แจง ──────────────────────────────────────────────────────
children.push(EYEBROW('INSTRUCTIONS'), H('คำชี้แจงการใช้แบบประเมิน', HeadingLevel.HEADING_1, { before: 0 }))
children.push(P(
  'มาตรา 24(5) อนุญาตให้ประมวลผลข้อมูลส่วนบุคคลได้โดยไม่ต้องขอความยินยอม หากเป็นการจำเป็นเพื่อประโยชน์โดยชอบ ' +
  'ด้วยกฎหมายของผู้ควบคุมข้อมูลส่วนบุคคลหรือของบุคคลอื่น เว้นแต่ประโยชน์ดังกล่าวมีความสำคัญน้อยกว่าสิทธิ ' +
  'ขั้นพื้นฐานในข้อมูลส่วนบุคคลของเจ้าของข้อมูล'))
children.push(P(
  'ข้อยกเว้นท้ายวรรคทำให้การอ้างฐานนี้ต้องมีการชั่งน้ำหนักเสมอ การประเมินจึงเป็นภาระของผู้ควบคุมข้อมูล ' +
  'ที่ต้องพิสูจน์ได้ว่าได้ชั่งน้ำหนักแล้วจริง ไม่ใช่การอ้างลอย ๆ เอกสาร LIA คือหลักฐานนั้น'))

children.push(H('การทดสอบ 3 ขั้น', HeadingLevel.HEADING_2))
children.push(table([1300, 2200, 4900], [
  new TableRow({ children: [
    cell('ขั้นที่', 1300, { head: true }), cell('ชื่อการทดสอบ', 2200, { head: true }), cell('คำถามหลัก', 4900, { head: true }),
  ]}),
  ...[
    ['1', 'Purpose Test', 'ประโยชน์ที่อ้างคืออะไร เป็นประโยชน์โดยชอบด้วยกฎหมายจริงหรือไม่ ใครได้ประโยชน์'],
    ['2', 'Necessity Test', 'การประมวลผลนี้จำเป็นต่อการบรรลุประโยชน์นั้นหรือไม่ มีวิธีอื่นที่กระทบน้อยกว่าหรือไม่'],
    ['3', 'Balancing Test', 'ผลกระทบต่อเจ้าของข้อมูลเป็นอย่างไร เจ้าของข้อมูลคาดหมายได้หรือไม่ ประโยชน์ยังหนักกว่าสิทธิหรือไม่'],
  ].map(r => new TableRow({ children: [
    cell(r[0], 1300, { bold: true, align: AlignmentType.CENTER }), cell(r[1], 2200, { bold: true }), cell(r[2], 4900),
  ]})),
]))

children.push(H('ขั้นตอนการกรอก', HeadingLevel.HEADING_2))
children.push(
  BULLET('หัวหน้าแผนกเจ้าของกิจกรรมเป็นผู้กรอกช่องที่เว้นว่างไว้ทั้งหมด'),
  BULLET('ข้อมูลกิจกรรมในกรอบด้านบนของแต่ละแบบดึงมาจาก RoPA อัตโนมัติ หากไม่ถูกต้องให้แก้ที่ RoPA ก่อน'),
  BULLET('หากผลการทดสอบขั้นที่ 3 สรุปว่าสิทธิของเจ้าของข้อมูลหนักกว่า ต้องเปลี่ยนไปใช้ฐานอื่นหรือขอความยินยอมตามมาตรา 19'),
  BULLET('เมื่อกรอกครบให้ส่ง DPO ลงนามอนุมัติ และทบทวนใหม่ทุกปีหรือเมื่อกิจกรรมเปลี่ยนแปลงอย่างมีนัยสำคัญ'),
  BULLET('กิจกรรมที่มีข้อมูลอ่อนไหวตามมาตรา 26 ไม่สามารถใช้ฐานมาตรา 24(5) เพียงลำพังได้ ต้องมีฐานตามมาตรา 26 ประกอบ'),
)

children.push(H('สรุปกิจกรรมที่ต้องจัดทำ LIA', HeadingLevel.HEADING_2))
{
  const by = {}
  items.forEach(i => (by[i.dept] = (by[i.dept] || 0) + 1))
  const sens = {}
  items.filter(i => i.sensitive).forEach(i => (sens[i.dept] = (sens[i.dept] || 0) + 1))
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1])
  children.push(table([3400, 1500, 1600, 1900], [
    new TableRow({ children: [
      cell('แผนก / ฝ่าย', 3400, { head: true }),
      cell('จำนวน LIA', 1500, { head: true, align: AlignmentType.RIGHT }),
      cell('ข้อมูลอ่อนไหว', 1600, { head: true, align: AlignmentType.RIGHT }),
      cell('ผู้รับผิดชอบ', 1900, { head: true }),
    ]}),
    ...rows.map(([d, n]) => new TableRow({ children: [
      cell(d, 3400),
      cell(String(n), 1500, { align: AlignmentType.RIGHT }),
      cell(sens[d] ? String(sens[d]) : '—', 1600, { align: AlignmentType.RIGHT, color: sens[d] ? ACCENT : MUTED, bold: !!sens[d] }),
      cell('', 1900, { fill: true }),
    ]})),
    new TableRow({ children: [
      cell('รวม', 3400, { bold: true }),
      cell(String(items.length), 1500, { bold: true, align: AlignmentType.RIGHT }),
      cell(String(items.filter(i => i.sensitive).length), 1600, { bold: true, align: AlignmentType.RIGHT, color: ACCENT }),
      cell('', 1900),
    ]}),
  ]))
}

// ── แบบประเมินรายกิจกรรม ──────────────────────────────────────────
items.forEach((it, idx) => {
  children.push(new Paragraph({ children: [new PageBreak()] }))
  children.push(EYEBROW(`LIA ${String(idx + 1).padStart(3, '0')} / ${items.length}`))
  children.push(new Paragraph({
    spacing: { after: 160 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: INK } },
    children: [new TextRun({ text: it.activity, font: FONT, size: 26, bold: true, color: INK })],
  }))

  // ข้อมูลจาก RoPA
  children.push(table([1700, 6700], [
    new TableRow({ children: [cell('ข้อมูลจาก RoPA', 1700, { head: true }), cell('(ระบบดึงอัตโนมัติ — ห้ามแก้ในเอกสารนี้)', 6700, { head: true })] }),
    ...[
      ['รหัสกิจกรรม', it.id],
      ['แผนก / ฝ่าย', it.dept],
      ['วัตถุประสงค์', it.purpose || '—'],
      ['เจ้าของข้อมูล', it.dataSubject || '—'],
      ['ประเภทข้อมูล', it.dataTypes || '—'],
      ['ผู้รับข้อมูล', it.recipients || '—'],
      ['ระยะเวลาเก็บรักษา', it.retention || '—'],
      ['สถานที่จัดเก็บ', it.storageLocation || '—'],
      ['มาตรการความปลอดภัย', it.securityMeasures || '—'],
    ].map(([a, b]) => new TableRow({ children: [cell(a, 1700, { bold: true, size: 17 }), cell(b, 6700, { size: 17 })] })),
    new TableRow({ children: [
      cell('ข้อมูลอ่อนไหว', 1700, { bold: true, size: 17 }),
      cell(it.sensitive ? `ใช่ — ${it.sensitiveType || 'ระบุใน RoPA'} (ต้องมีฐาน ม.26 ประกอบ)` : 'ไม่ใช่',
        6700, { size: 17, color: it.sensitive ? ACCENT : INK, bold: it.sensitive }),
    ]}),
  ]))

  // ขั้นที่ 1
  children.push(H('ขั้นที่ 1 — Purpose Test', HeadingLevel.HEADING_3, { before: 260 }))
  children.push(table([3100, 5300], [
    ...[
      'ประโยชน์โดยชอบที่อ้างคืออะไร ระบุให้ชัดเจน',
      'ใครเป็นผู้ได้รับประโยชน์ (บริษัท / พนักงาน / ลูกค้า / บุคคลที่สาม)',
      'ประโยชน์นี้ชอบด้วยกฎหมายอย่างไร อ้างอิงกฎ ระเบียบ หรือมาตรฐานใด',
      'หากไม่ประมวลผลข้อมูลนี้จะเกิดผลเสียอย่างไร',
    ].map(q => new TableRow({ children: [cell(q, 3100, { size: 17 }), cell([BLANK, BLANK], 5300, { fill: true })] })),
  ]))

  // ขั้นที่ 2
  children.push(H('ขั้นที่ 2 — Necessity Test', HeadingLevel.HEADING_3))
  children.push(table([3100, 5300], [
    ...[
      'การประมวลผลนี้จำเป็นต่อการบรรลุประโยชน์ข้างต้นอย่างไร',
      'มีวิธีอื่นที่บรรลุประโยชน์เดียวกันโดยกระทบเจ้าของข้อมูลน้อยกว่าหรือไม่ ถ้ามี เหตุใดจึงไม่เลือกวิธีนั้น',
      'ข้อมูลที่เก็บเป็นเท่าที่จำเป็นหรือไม่ (ม.22) มีรายการใดตัดออกได้',
      'ระยะเวลาเก็บรักษาเหมาะสมกับวัตถุประสงค์หรือไม่',
    ].map(q => new TableRow({ children: [cell(q, 3100, { size: 17 }), cell([BLANK, BLANK], 5300, { fill: true })] })),
  ]))

  // ขั้นที่ 3
  children.push(new Paragraph({ children: [new PageBreak()] }))
  children.push(EYEBROW(`LIA ${String(idx + 1).padStart(3, '0')} (ต่อ) — ${it.id}`))
  children.push(H('ขั้นที่ 3 — Balancing Test', HeadingLevel.HEADING_3, { before: 60 }))
  children.push(table([3100, 5300], [
    ...[
      'เจ้าของข้อมูลคาดหมายได้หรือไม่ว่าข้อมูลจะถูกใช้เช่นนี้',
      'ความสัมพันธ์ระหว่างบริษัทกับเจ้าของข้อมูลเป็นอย่างไร มีความไม่เท่าเทียมของอำนาจหรือไม่',
      'ผลกระทบต่อเจ้าของข้อมูลหากข้อมูลรั่วไหลหรือถูกใช้ผิดวัตถุประสงค์',
      'มีเจ้าของข้อมูลที่เป็นผู้เยาว์หรือกลุ่มเปราะบางหรือไม่',
      'มาตรการลดผลกระทบที่จัดให้ (การแจ้ง การจำกัดสิทธิเข้าถึง การทำให้ไม่ระบุตัวตน ฯลฯ)',
      'ช่องทางที่เจ้าของข้อมูลใช้สิทธิคัดค้านตาม ม.32',
    ].map(q => new TableRow({ children: [cell(q, 3100, { size: 17 }), cell([BLANK, BLANK], 5300, { fill: true })] })),
  ]))

  // สรุปผล
  children.push(H('ผลการประเมิน', HeadingLevel.HEADING_3))
  children.push(table([3100, 5300], [
    new TableRow({ children: [
      cell('ข้อสรุป', 3100, { size: 17, bold: true }),
      cell([
        '☐  ประโยชน์โดยชอบหนักกว่าสิทธิของเจ้าของข้อมูล — ใช้ ม.24(5) ได้',
        '☐  ใช้ ม.24(5) ได้ แต่ต้องเพิ่มมาตรการลดผลกระทบตามที่ระบุไว้ข้างต้น',
        '☐  สิทธิของเจ้าของข้อมูลหนักกว่า — ต้องเปลี่ยนฐานหรือขอความยินยอมตาม ม.19',
      ], 5300, { fill: true, size: 17 }),
    ]}),
    new TableRow({ children: [
      cell('เหตุผลประกอบข้อสรุป', 3100, { size: 17 }),
      cell([BLANK, BLANK, BLANK], 5300, { fill: true }),
    ]}),
    new TableRow({ children: [
      cell('กำหนดทบทวนครั้งถัดไป', 3100, { size: 17 }),
      cell(BLANK, 5300, { fill: true }),
    ]}),
  ]))

  // ลงนาม
  children.push(H('การลงนาม', HeadingLevel.HEADING_3))
  children.push(table([2800, 2800, 2800], [
    new TableRow({ children: [
      cell('ผู้จัดทำ (หัวหน้าแผนก)', 2800, { head: true }),
      cell('ผู้ทบทวน (DPO)', 2800, { head: true }),
      cell('ผู้อนุมัติ', 2800, { head: true }),
    ]}),
    new TableRow({ children: [
      cell(['', '', 'ลงชื่อ ..............................'], 2800),
      cell(['', '', 'ลงชื่อ ..............................'], 2800),
      cell(['', '', 'ลงชื่อ ..............................'], 2800),
    ]}),
    new TableRow({ children: [
      cell('ชื่อ / วันที่ ....................', 2800, { size: 17, color: MUTED }),
      cell('ชื่อ / วันที่ ....................', 2800, { size: 17, color: MUTED }),
      cell('ชื่อ / วันที่ ....................', 2800, { size: 17, color: MUTED }),
    ]}),
  ]))
})

const doc = new Document({
  creator: 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล — R&B Food Supply PCL',
  title: 'แบบประเมินประโยชน์โดยชอบด้วยกฎหมาย (LIA)',
  description: 'Legitimate Interest Assessment ตามมาตรา 24(5) พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562',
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
        children: [new TextRun({ text: 'R&B Food Supply PCL — LIA ตามมาตรา 24(5)', font: FONT, size: 15, color: MUTED })],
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
  console.log('LIA forms:', items.length, '| sensitive:', items.filter(i => i.sensitive).length)
})
