/* ทะเบียนความเสี่ยงและแผนจัดการ — ISO/IEC 27005 ประกอบ ISO/IEC 27001:2022 ข้อ 6.1.2–6.1.3 */
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  PageBreak, Header, Footer, PageNumber, LevelFormat, PageOrientation,
} = require('docx')

const ROOT = path.resolve(__dirname, '..')
const OUT = path.join('D:', 'RBF_PDPA', 'RBF-ISMS-ทะเบียนความเสี่ยง.docx')

const FONT = 'Tahoma'
const INK = '111111', MUTED = '5A5A5A', ACCENT = 'CC1E1E'
const RULE = 'D0D0D0', HEAD_BG = 'F2F2F2'
const GREEN = '166534', AMBER = '92400E', DARKRED = '7F1D1D'

const risks = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/risk-register.json'), 'utf8'))

const LV_LABEL = { low: 'ต่ำ', medium: 'ปานกลาง', high: 'สูง', critical: 'สูงมาก' }
const LV_COLOR = { low: GREEN, medium: AMBER, high: ACCENT, critical: DARKRED }
const TR_LABEL = { modify: 'ลดความเสี่ยง', retain: 'ยอมรับ', avoid: 'หลีกเลี่ยง', share: 'ถ่ายโอน' }
const levelOf = s => s >= 15 ? 'critical' : s >= 10 ? 'high' : s >= 5 ? 'medium' : 'low'

const inh = risks.reduce((m, r) => (m[r.level] = (m[r.level] || 0) + 1, m), {})
const res = risks.reduce((m, r) => (m[r.residualLevel] = (m[r.residualLevel] || 0) + 1, m), {})

const P = (t, o = {}) => new Paragraph({
  spacing: { after: o.after ?? 125, line: 310 },
  children: [new TextRun({ text: t, font: FONT, size: o.size ?? 20, bold: o.bold, italics: o.italic, color: o.color ?? INK })],
})
const H = (t, lv, o = {}) => new Paragraph({
  heading: lv, spacing: { before: o.before ?? (lv === HeadingLevel.HEADING_1 ? 320 : 230), after: 130 },
  children: [new TextRun({ text: t, font: FONT, bold: true, color: INK, size: lv === HeadingLevel.HEADING_1 ? 27 : 21 })],
})
const EYEBROW = t => new Paragraph({
  spacing: { after: 50 },
  children: [new TextRun({ text: t, font: FONT, size: 15, bold: true, color: MUTED, characterSpacing: 30 })],
})
const BULLET = t => new Paragraph({
  numbering: { reference: 'dash', level: 0 }, spacing: { after: 75, line: 300 },
  children: [new TextRun({ text: t, font: FONT, size: 19, color: INK })],
})

function cell(text, w, o = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    shading: o.fill ? { type: ShadingType.CLEAR, fill: o.fill, color: 'auto' }
      : o.head ? { type: ShadingType.CLEAR, fill: HEAD_BG, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 95, right: 95 },
    children: (Array.isArray(text) ? text : [text]).map(t => new Paragraph({
      alignment: o.align, spacing: { after: 0, line: 250 },
      children: [new TextRun({
        text: String(t), font: FONT, size: o.size ?? 15,
        bold: o.head || o.bold, color: o.color ?? (o.head ? MUTED : INK),
      })],
    })),
  })
}
function table(widths, head, rows, opts = {}) {
  const al = opts.align || []
  return new Table({
    columnWidths: widths,
    width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: RULE },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: RULE },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 3, color: 'E4E4E4' },
      insideVertical: { style: BorderStyle.SINGLE, size: 3, color: 'EDEDED' },
    },
    rows: [
      ...(head ? [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, widths[i], { head: true, align: al[i] })) })] : []),
      ...rows.map(r => new TableRow({
        children: r.map((c, i) => cell(
          typeof c === 'object' && !Array.isArray(c) ? c.t : c, widths[i],
          {
            align: al[i], size: opts.size,
            bold: typeof c === 'object' && !Array.isArray(c) && c.bold,
            color: typeof c === 'object' && !Array.isArray(c) ? c.color : undefined,
            fill: typeof c === 'object' && !Array.isArray(c) ? c.fill : undefined,
          })),
      })),
    ],
  })
}
const C = AlignmentType.CENTER
const R_ = AlignmentType.RIGHT

const children = []

// ══ ปก ══
children.push(
  new Paragraph({ spacing: { before: 1250, after: 0 }, children: [
    new TextRun({ text: 'บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)', font: FONT, size: 18, color: MUTED }),
  ]}),
  new Paragraph({ spacing: { after: 460 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: INK } }, children: [
    new TextRun({ text: 'R&B FOOD SUPPLY PUBLIC COMPANY LIMITED', font: FONT, size: 15, color: MUTED, characterSpacing: 40 }),
  ]}),
  new Paragraph({ spacing: { after: 90 }, children: [
    new TextRun({ text: 'ทะเบียนความเสี่ยง', font: FONT, size: 46, bold: true, color: INK }),
  ]}),
  new Paragraph({ spacing: { after: 320 }, children: [
    new TextRun({ text: 'และแผนจัดการความเสี่ยง', font: FONT, size: 46, bold: true, color: ACCENT }),
  ]}),
  P('ISO/IEC 27005 ประกอบ ISO/IEC 27001:2022 ข้อ 6.1.2 และ 6.1.3', { size: 22, color: MUTED, after: 40 }),
  P('และประกาศคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2565 ข้อ 4(3) และ 4(4)', { size: 22, color: MUTED, after: 560 }),
)
children.push(table([2400, 6000], null, [
  ['ขอบเขต', 'ระบบ PDPA Manager และกระบวนการประมวลผลข้อมูลส่วนบุคคลของบริษัท'],
  ['จำนวนความเสี่ยง', `${risks.length} รายการ`],
  ['เกณฑ์ความเสี่ยง', 'โอกาสเกิด 1–5 คูณ ผลกระทบ 1–5 · 1–4 ต่ำ · 5–9 ปานกลาง · 10–14 สูง · 15–25 สูงมาก'],
  ['ก่อนจัดการ', `สูงมาก ${inh.critical ?? 0} · สูง ${inh.high ?? 0} · ปานกลาง ${inh.medium ?? 0} · ต่ำ ${inh.low ?? 0}`],
  ['หลังจัดการ', { t: `สูง ${res.high ?? 0} · ปานกลาง ${res.medium ?? 0} · ต่ำ ${res.low ?? 0}`, bold: true }],
  ['ผู้จัดทำ', 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล — โฆษิต แก้วเต่า (DPO)'],
  ['สถานะเอกสาร', { t: 'ฉบับร่าง — รอเจ้าของความเสี่ยงทบทวนและอนุมัติความเสี่ยงคงเหลือ', bold: true, color: ACCENT }],
  ['ฉบับที่ / วันที่', '1.0 — 6 สิงหาคม 2569'],
].map(r => [{ t: r[0], bold: true }, r[1]]), { size: 17 }))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 1 วิธีการ ══
children.push(EYEBROW('METHODOLOGY'), H('1. วิธีการประเมินความเสี่ยง', HeadingLevel.HEADING_1, { before: 0 }))
children.push(P(
  'การประเมินใช้แนวทางตาม ISO/IEC 27005 โดยระบุทรัพย์สินสารสนเทศ ภัยคุกคาม และช่องโหว่ที่ทำให้ภัยคุกคามนั้นเกิดขึ้นได้ ' +
  'แล้ววิเคราะห์โอกาสเกิดและผลกระทบ เพื่อให้การเลือกมาตรการควบคุมใน SoA มีที่มาจากความเสี่ยงจริง ' +
  'มิใช่การหยิบมาตรการมาใช้โดยไม่มีเหตุผลรองรับ'))

children.push(H('เกณฑ์โอกาสเกิดและผลกระทบ', HeadingLevel.HEADING_2))
children.push(table([900, 2400, 5100],
  ['คะแนน', 'โอกาสเกิด', 'ผลกระทบต่อสิทธิของเจ้าของข้อมูลและต่อองค์กร'],
  [
    ['1', 'ต่ำมาก — แทบไม่เกิด', 'แทบไม่กระทบ แก้ไขได้ทันทีโดยไม่มีผู้ใดเสียหาย'],
    ['2', 'ต่ำ — อาจเกิดได้ในรอบหลายปี', 'กระทบเล็กน้อย ไม่กระทบสิทธิของเจ้าของข้อมูล'],
    ['3', 'ปานกลาง — อาจเกิดได้ในรอบปี', 'กระทบการดำเนินงาน หรือกระทบสิทธิของเจ้าของข้อมูลบางส่วน'],
    ['4', 'สูง — มีแนวโน้มเกิดในรอบปี', 'กระทบสิทธิของเจ้าของข้อมูลอย่างชัดเจน หรือเสี่ยงถูกร้องเรียน'],
    ['5', 'สูงมาก — เกิดขึ้นแล้วหรือใกล้เกิด', 'ข้อมูลรั่วไหลเป็นวงกว้าง เสี่ยงโทษปรับทางปกครอง หรือเสียชื่อเสียงองค์กร'],
  ], { align: [C, null, null] }))

children.push(H('ตารางระดับความเสี่ยง 5 × 5', HeadingLevel.HEADING_2))
{
  const rows = []
  for (let L = 5; L >= 1; L--) {
    const row = [{ t: `โอกาส ${L}`, bold: true }]
    for (let I = 1; I <= 5; I++) {
      const s = L * I
      const lv = levelOf(s)
      const n = risks.filter(r => r.likelihood === L && r.impact === I).length
      row.push({ t: n ? `${s} (${n})` : String(s), bold: !!n, color: 'FFFFFF', fill: LV_COLOR[lv].replace('#', '') })
    }
    rows.push(row)
  }
  rows.push([{ t: '', bold: true }, ...[1, 2, 3, 4, 5].map(i => ({ t: `ผลกระทบ ${i}`, bold: true }))])
  children.push(table([1400, 1400, 1400, 1400, 1400, 1400], null, rows,
    { align: [C, C, C, C, C, C], size: 15 }))
}
children.push(P('ตัวเลขในวงเล็บคือจำนวนความเสี่ยงที่อยู่ในช่องนั้นก่อนการจัดการ', { italic: true, color: MUTED, size: 18 }))

children.push(H('วิธีจัดการความเสี่ยง', HeadingLevel.HEADING_2))
children.push(table([2000, 6400],
  ['วิธี', 'ความหมาย'],
  [
    ['ลดความเสี่ยง (Modify)', 'ใช้มาตรการควบคุมเพื่อลดโอกาสเกิดหรือผลกระทบ เป็นวิธีหลักที่ใช้ในทะเบียนนี้'],
    ['ยอมรับ (Retain)', 'ยอมรับความเสี่ยงโดยไม่จัดการเพิ่ม ต้องได้รับอนุมัติจากเจ้าของความเสี่ยง'],
    ['หลีกเลี่ยง (Avoid)', 'ยกเลิกกิจกรรมที่ก่อให้เกิดความเสี่ยงนั้น'],
    ['ถ่ายโอน (Share)', 'ถ่ายโอนความเสี่ยงบางส่วนให้บุคคลภายนอก เช่น ทำประกัน หรือกำหนดในสัญญา'],
  ]))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 2 สรุป ══
children.push(EYEBROW('SUMMARY'), H('2. สรุปผลการประเมิน', HeadingLevel.HEADING_1, { before: 0 }))
children.push(table([2400, 1600, 1600, 2800],
  ['ระดับความเสี่ยง', 'ก่อนจัดการ', 'หลังจัดการ', 'เกณฑ์การดำเนินการ'],
  [
    ['สูงมาก (15–25)', String(inh.critical ?? 0), String(res.critical ?? 0), 'ต้องจัดการทันทีและรายงานผู้บริหาร'],
    ['สูง (10–14)', String(inh.high ?? 0), String(res.high ?? 0), 'ต้องมีแผนจัดการและกำหนดเวลาแล้วเสร็จ'],
    ['ปานกลาง (5–9)', String(inh.medium ?? 0), String(res.medium ?? 0), 'จัดการตามความเหมาะสมของทรัพยากร'],
    ['ต่ำ (1–4)', String(inh.low ?? 0), String(res.low ?? 0), 'ยอมรับได้โดยไม่ต้องจัดการเพิ่ม'],
  ], { align: [null, R_, R_, null] }))
children.push(P(
  `หากดำเนินการตามแผนจัดการครบทุกรายการ ความเสี่ยงระดับสูงมากจะลดลงจาก ${inh.critical ?? 0} รายการเหลือ ${res.critical ?? 0} รายการ ` +
  `และความเสี่ยงระดับสูงจะเหลือ ${res.high ?? 0} รายการ ซึ่งเป็นระดับที่เจ้าของความเสี่ยงต้องพิจารณายอมรับเป็นความเสี่ยงคงเหลือ`, { before: 160 }))

children.push(H('ความเสี่ยงที่ต้องจัดการก่อน 5 อันดับ', HeadingLevel.HEADING_2))
children.push(table([800, 3400, 1100, 1500, 1600],
  ['รหัส', 'ภัยคุกคาม', 'คะแนน', 'มาตรการหลัก', 'กำหนดเสร็จ'],
  [...risks].sort((a, b) => b.score - a.score).slice(0, 5).map(r => [
    r.id, r.threat,
    { t: `${r.likelihood}×${r.impact}=${r.score}`, bold: true, color: LV_COLOR[r.level] },
    r.controls.slice(0, 3).join(' '), r.dueDate,
  ]), { align: [C, null, C, null, null] }))

children.push(H('ความเชื่อมโยงกับ SoA', HeadingLevel.HEADING_2))
children.push(P(
  'ทุกความเสี่ยงในทะเบียนนี้อ้างอิงมาตรการจาก Annex A ที่ระบุไว้ในเอกสารแสดงการบังคับใช้ (SoA) ' +
  'ทำให้ตรวจสอบย้อนกลับได้ว่ามาตรการแต่ละข้อถูกเลือกเพราะความเสี่ยงใด'))
{
  const map = {}
  risks.forEach(r => r.controls.forEach(c => (map[c] = map[c] ?? []).push(r.id)))
  const rows = Object.entries(map).sort((a, b) => b[1].length - a[1].length).slice(0, 12)
    .map(([c, ids]) => [c, String(ids.length), ids.join(', ')])
  children.push(table([1500, 1300, 5600],
    ['Annex A', 'จำนวนความเสี่ยงที่อ้างถึง', 'รหัสความเสี่ยง'],
    rows, { align: [null, C, null] }))
}

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 3 ทะเบียนรายรายการ ══
children.push(EYEBROW('RISK REGISTER'), H('3. ทะเบียนความเสี่ยงรายรายการ', HeadingLevel.HEADING_1, { before: 0 }))

for (const r of [...risks].sort((a, b) => b.score - a.score)) {
  children.push(new Paragraph({
    spacing: { before: 300, after: 130 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: RULE } },
    children: [
      new TextRun({ text: `${r.id}  `, font: FONT, size: 22, bold: true, color: ACCENT }),
      new TextRun({ text: r.threat, font: FONT, size: 22, bold: true, color: INK }),
    ],
  }))
  children.push(table([1900, 6500], null, [
    ['ทรัพย์สินสารสนเทศ', r.asset],
    ['ช่องโหว่', r.vulnerability],
    ['ก่อนจัดการ', { t: `โอกาส ${r.likelihood} × ผลกระทบ ${r.impact} = ${r.score} · ระดับ${LV_LABEL[r.level]}`, bold: true, color: LV_COLOR[r.level] }],
    ['วิธีจัดการ', TR_LABEL[r.treatment]],
    ['มาตรการ Annex A', r.controls.join(' · ')],
    ['แผนจัดการ', r.plan],
    ['หลังจัดการ', { t: `โอกาส ${r.residualLikelihood} × ผลกระทบ ${r.residualImpact} = ${r.residualScore} · ระดับ${LV_LABEL[r.residualLevel]}`, bold: true, color: LV_COLOR[r.residualLevel] }],
    ['เจ้าของความเสี่ยง', r.owner],
    ['กำหนดแล้วเสร็จ', r.dueDate],
    ['อนุมัติความเสี่ยงคงเหลือ', '☐  อนุมัติ        ☐  ไม่อนุมัติ ต้องลดเพิ่ม        ลงชื่อ ......................... วันที่ ..............'],
  ].map(x => [{ t: x[0], bold: true }, x[1]]), { size: 16 }))
}

// ══ 4 ข้อจำกัด ══
children.push(new Paragraph({ children: [new PageBreak()] }))
children.push(EYEBROW('LIMITATIONS'), H('4. ข้อจำกัดและการทบทวน', HeadingLevel.HEADING_1, { before: 0 }))
children.push(
  BULLET('ค่าโอกาสเกิดและผลกระทบเป็นการประเมินเชิงคุณภาพจากการวิเคราะห์ระบบและช่องว่างที่พบใน SoA ยังไม่ได้ผ่านการประชุมประเมินร่วมกับเจ้าของความเสี่ยงทุกฝ่าย'),
  BULLET('ความเสี่ยงด้านกายภาพและด้านบุคลากรประเมินจากข้อมูลใน RoPA เป็นหลัก ยังไม่ได้ตรวจสอบหน้างานจริง'),
  BULLET('ยังไม่ได้ประเมินความเสี่ยงของกระบวนการที่ไม่ผ่านระบบ PDPA Manager เช่น การจัดเก็บเอกสารกระดาษของแต่ละแผนก'),
  BULLET('ความเสี่ยงคงเหลือยังไม่ผ่านการอนุมัติของเจ้าของความเสี่ยงตามข้อ 6.1.3 (ฉ) จึงยังใช้อ้างอิงต่อหน่วยรับรองไม่ได้'),
  BULLET('ต้องทบทวนทะเบียนนี้ตามรอบที่กำหนด และทุกครั้งที่มีการเปลี่ยนแปลงสำคัญตามข้อ 8.2 รวมถึงทุกครั้งที่เกิดเหตุละเมิดข้อมูลตามข้อ 5 ของประกาศ คคส. พ.ศ. 2565'),
)

children.push(H('รอบการทบทวน', HeadingLevel.HEADING_2))
children.push(table([2200, 3200, 3000],
  ['ความถี่', 'กิจกรรม', 'ผู้รับผิดชอบ'],
  [
    ['ทุกไตรมาส', 'ทบทวนความคืบหน้าของแผนจัดการความเสี่ยงระดับสูงและสูงมาก', 'DPO'],
    ['ทุกปี', 'ทบทวนทะเบียนความเสี่ยงทั้งหมดและปรับปรุง SoA ให้สอดคล้อง', 'DPO / เจ้าของความเสี่ยง'],
    ['เมื่อมีการเปลี่ยนแปลงสำคัญ', 'ประเมินความเสี่ยงใหม่เมื่อเพิ่มระบบ เปลี่ยนผู้ให้บริการ หรือเปลี่ยนกระบวนการ', 'DPO / IT'],
    ['เมื่อเกิดเหตุละเมิด', 'ทบทวนความเสี่ยงและมาตรการที่เกี่ยวข้องทันที', 'DPO / IT'],
  ]))

children.push(P(
  'หมายเหตุ: การอ้างอิงข้อกำหนดในเอกสารฉบับนี้จัดทำเพื่อประกอบการพิจารณาภายใน ' +
  'ควรให้ผู้ตรวจประเมินที่มีคุณวุฒิตรวจทานก่อนใช้อ้างอิงต่อหน่วยรับรอง',
  { italic: true, color: MUTED, size: 18, before: 200 }))

children.push(new Paragraph({ spacing: { before: 420 }, children: [] }))
children.push(table([2800, 2800, 2800],
  ['ผู้จัดทำ', 'ผู้ทบทวน', 'ผู้อนุมัติ'],
  [
    [['', '', 'ลงชื่อ ..........................'], ['', '', 'ลงชื่อ ..........................'], ['', '', 'ลงชื่อ ..........................']],
    ['DPO / วันที่ ................', 'ผู้จัดการฝ่าย IT / วันที่ ................', 'ผู้บริหารสูงสุด / วันที่ ................'],
  ]))

const doc = new Document({
  creator: 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล — R&B Food Supply PCL',
  title: 'ทะเบียนความเสี่ยงและแผนจัดการความเสี่ยง',
  description: 'ISO/IEC 27005 ประกอบ ISO/IEC 27001:2022 ข้อ 6.1.2–6.1.3',
  numbering: {
    config: [{
      reference: 'dash',
      levels: [{ level: 0, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 400, hanging: 200 } } } }],
    }],
  },
  styles: { default: { document: { run: { font: FONT, size: 20, color: INK } } } },
  sections: [{
    properties: { page: { margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } },
    headers: {
      default: new Header({ children: [new Paragraph({
        alignment: AlignmentType.RIGHT,
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE } },
        children: [new TextRun({ text: 'R&B Food Supply PCL — ทะเบียนความเสี่ยง v1.0', font: FONT, size: 15, color: MUTED })],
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
  console.log('risks:', risks.length, '| inherent:', JSON.stringify(inh), '| residual:', JSON.stringify(res))
})
