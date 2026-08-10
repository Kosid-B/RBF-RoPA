/* เอกสารแสดงการบังคับใช้มาตรการ (SoA) + Gap Analysis — ISO/IEC 27001:2022 x ประกาศ คคส. 2565 */
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  PageBreak, Header, Footer, PageNumber, LevelFormat,
} = require('docx')

const ROOT = path.resolve(__dirname, '..')
const OUT = path.join('D:', 'RBF_PDPA', 'RBF-ISMS-SoA-และ-Gap-Analysis.docx')

const FONT = 'Tahoma'
const INK = '111111', MUTED = '5A5A5A', ACCENT = 'CC1E1E'
const RULE = 'D0D0D0', HEAD_BG = 'F2F2F2'
const GREEN = '166534', AMBER = '92400E'

const controls = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/isms-controls.json'), 'utf8'))

const CAT_LABEL = {
  organizational: 'หมวด 5 — มาตรการเชิงองค์กร',
  people: 'หมวด 6 — มาตรการด้านบุคลากร',
  physical: 'หมวด 7 — มาตรการเชิงกายภาพ',
  technological: 'หมวด 8 — มาตรการเชิงเทคโนโลยี',
}
const ST_LABEL = {
  implemented: 'นำมาใช้แล้ว', partial: 'นำมาใช้บางส่วน',
  gap: 'ยังไม่ได้ดำเนินการ', na: 'ไม่นำมาใช้',
}
const ST_COLOR = { implemented: GREEN, partial: AMBER, gap: ACCENT, na: MUTED }
const ST_SCORE = { implemented: 1, partial: 0.5, gap: 0, na: null }

const counts = controls.reduce((m, c) => (m[c.defaultStatus] = (m[c.defaultStatus] || 0) + 1, m), {})
const scored = controls.filter(c => ST_SCORE[c.defaultStatus] !== null)
const pct = Math.round(scored.reduce((s, c) => s + ST_SCORE[c.defaultStatus], 0) / scored.length * 100)

const P = (text, o = {}) => new Paragraph({
  spacing: { after: o.after ?? 130, line: 315 },
  alignment: o.align,
  children: [new TextRun({
    text, font: FONT, size: o.size ?? 20,
    bold: o.bold, italics: o.italic, color: o.color ?? INK,
  })],
})
const H = (text, level, o = {}) => new Paragraph({
  heading: level,
  spacing: { before: o.before ?? (level === HeadingLevel.HEADING_1 ? 330 : 240), after: 130 },
  children: [new TextRun({
    text, font: FONT, bold: true, color: INK,
    size: level === HeadingLevel.HEADING_1 ? 27 : 22,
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
    margins: { top: 65, bottom: 65, left: 100, right: 100 },
    children: (Array.isArray(text) ? text : [text]).map(t => new Paragraph({
      alignment: o.align,
      spacing: { after: 0, line: 255 },
      children: [new TextRun({
        text: String(t), font: FONT, size: o.size ?? 16,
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
          typeof c === 'object' && !Array.isArray(c) ? c.t : c, widths[i],
          {
            align: al[i],
            bold: typeof c === 'object' && !Array.isArray(c) && c.bold,
            color: typeof c === 'object' && !Array.isArray(c) ? c.color : undefined,
            size: opts.size,
          })),
      })),
    ],
  })
}
const R = AlignmentType.RIGHT
const C = AlignmentType.CENTER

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
    new TextRun({ text: 'เอกสารแสดงการบังคับใช้', font: FONT, size: 44, bold: true, color: INK }),
  ]}),
  new Paragraph({ spacing: { after: 90 }, children: [
    new TextRun({ text: 'มาตรการควบคุม', font: FONT, size: 44, bold: true, color: INK }),
  ]}),
  new Paragraph({ spacing: { after: 300 }, children: [
    new TextRun({ text: 'Statement of Applicability', font: FONT, size: 26, bold: true, color: ACCENT }),
  ]}),
  P('ISO/IEC 27001:2022 ข้อ 6.1.3 (ง) ประกอบประกาศคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล', { size: 21, color: MUTED, after: 40 }),
  P('เรื่อง มาตรการรักษาความมั่นคงปลอดภัยของผู้ควบคุมข้อมูลส่วนบุคคล พ.ศ. 2565', { size: 21, color: MUTED, after: 560 }),
)
children.push(table([2400, 6000], null, [
  ['ขอบเขต ISMS', 'ระบบ PDPA Manager และกระบวนการประมวลผลข้อมูลส่วนบุคคลของบริษัท ครอบคลุม 303 กิจกรรม ใน 27 แผนก/ฝ่าย'],
  ['มาตรฐานอ้างอิง', 'ISO/IEC 27001:2022 · ISO/IEC 27002:2022 · ISO/IEC 27005 · ISO/IEC 27040:2015'],
  ['กฎหมายอ้างอิง', 'พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 มาตรา 37(1) และประกาศ คคส. พ.ศ. 2565'],
  ['จำนวนมาตรการ', `93 มาตรการตาม Annex A (องค์กร 37 · บุคลากร 8 · กายภาพ 14 · เทคโนโลยี 34)`],
  ['ความครบถ้วน', { t: `${pct}% จาก ${scored.length} มาตรการที่นำมาใช้`, bold: true }],
  ['ผู้จัดทำ', 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล — โฆษิต แก้วเต่า (DPO)'],
  ['สถานะเอกสาร', { t: 'ฉบับร่างเพื่อการทบทวน — สถานะเป็นผลประเมินเบื้องต้น รอ DPO ยืนยันรายมาตรการ', bold: true, color: ACCENT }],
  ['ฉบับที่ / วันที่', '1.0 — 6 สิงหาคม 2569'],
].map(r => [{ t: r[0], bold: true }, r[1]])))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 1 บทสรุป ══
children.push(EYEBROW('EXECUTIVE SUMMARY'), H('1. บทสรุปผู้บริหาร', HeadingLevel.HEADING_1, { before: 0 }))
children.push(P(
  'เอกสารฉบับนี้จัดทำขึ้นตามข้อ 6.1.3 (ง) ของ ISO/IEC 27001:2022 ซึ่งกำหนดให้องค์กรต้องจัดทำเอกสารแสดงการบังคับใช้ ' +
  'ระบุมาตรการที่นำมาใช้ เหตุผลของการนำมาใช้ และเหตุผลของการไม่นำมาใช้ ' +
  'โดยแม็ปคู่กับประกาศคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2565 ซึ่งเป็นมาตรฐานขั้นต่ำตามกฎหมายไทย'))

children.push(table([2900, 1300, 1400, 2800],
  ['สถานะ', 'จำนวน', 'สัดส่วน', 'ความหมาย'],
  [
    ['นำมาใช้แล้ว', String(counts.implemented ?? 0), `${Math.round((counts.implemented ?? 0) / 93 * 100)}%`, 'มีหลักฐานที่ตรวจประเมินได้ครบถ้วน'],
    ['นำมาใช้บางส่วน', String(counts.partial ?? 0), `${Math.round((counts.partial ?? 0) / 93 * 100)}%`, 'มีการปฏิบัติจริงแต่ยังขาดเอกสารหรือความครอบคลุม'],
    ['ยังไม่ได้ดำเนินการ', String(counts.gap ?? 0), `${Math.round((counts.gap ?? 0) / 93 * 100)}%`, 'ต้องจัดทำแผนจัดการความเสี่ยงรองรับ'],
    ['ไม่นำมาใช้', String(counts.na ?? 0), `${Math.round((counts.na ?? 0) / 93 * 100)}%`, 'มีเหตุผลรองรับตามข้อ 6.1.3'],
  ], { align: [null, R, R, null] }))

children.push(P(
  `คะแนนความครบถ้วน ${pct}% คำนวณจากมาตรการที่นำมาใช้ ${scored.length} รายการ ` +
  'โดยนำมาใช้แล้วนับเต็ม นำมาใช้บางส่วนนับครึ่ง และยังไม่ได้ดำเนินการนับศูนย์ ' +
  'ส่วนมาตรการที่ไม่นำมาใช้ไม่ถูกนับในตัวหาร เนื่องจากมีเหตุผลรองรับแล้ว', { after: 200 }))

children.push(H('จุดแข็งที่พบ', HeadingLevel.HEADING_2))
children.push(
  BULLET('การควบคุมการเข้าถึงตามข้อ 4(6)(ก) ของประกาศฯ ดำเนินการครบถ้วน โดยบังคับยืนยันตัวตนสองชั้นทั้งที่ middleware และในตัว API ทุกเส้นทางที่เข้าถึงข้อมูลส่วนบุคคล'),
  BULLET('การบันทึกเพื่อตรวจสอบย้อนหลังตามข้อ 4(6)(ง) มีครบ พร้อมออกแบบให้สอดคล้องหลักเก็บเท่าที่จำเป็นตามมาตรา 22 โดยไม่บันทึกเนื้อหาข้อมูลส่วนบุคคลที่ถูกเข้าถึง'),
  BULLET('การอำพรางข้อมูล (control 8.11) ทำได้ดีกว่ามาตรฐานขั้นต่ำ เนื่องจากตัวระบุของพนักงานถูกแปลงเป็นค่าที่ย้อนกลับไม่ได้ และหมายเลขไอพีถูกตัดท่อนสุดท้ายออก'),
  BULLET('ความตระหนักรู้ตามข้อ 4(7) มีกลไกต่อเนื่อง ทั้งบทความรายสัปดาห์ที่ DPO อนุมัติ และการวัดผลการรับทราบเป็นรายบุคคล'),
)

children.push(H('ช่องว่างสำคัญที่ต้องเร่งแก้', HeadingLevel.HEADING_2))
children.push(table([700, 1200, 3900, 2600],
  ['ที่', 'Control', 'ช่องว่าง', 'ผลกระทบทางกฎหมาย'],
  [
    ['1', '8.13, 5.30', 'ยังไม่มีการสำรองข้อมูล การทดสอบกู้คืน และยังไม่ได้กำหนด RTO/RPO', 'กระทบสภาพพร้อมใช้งาน (Availability) ตามข้อ 4(4) โดยตรง'],
    ['2', '5.20, 5.23', 'ยังไม่มีข้อตกลงประมวลผลข้อมูล (DPA) กับผู้ให้บริการคลาวด์ที่ใช้อยู่', 'ขัดข้อ 6 ของประกาศฯ และมาตรา 40 ซึ่งบังคับให้มีข้อตกลงเป็นลายลักษณ์อักษร'],
    ['3', '5.24–5.27', 'ยังไม่มีแผนเผชิญเหตุและทีมรับผิดชอบที่ผู้บริหารอนุมัติ', 'กระทบมาตรา 37(4) การแจ้งเหตุละเมิดภายใน 72 ชั่วโมง'],
    ['4', '7.14, 8.10', 'ยังไม่มีขั้นตอนล้างข้อมูลสื่อระดับ Clear / Purge / Destruct และการลบอัตโนมัติเมื่อครบกำหนด', 'กระทบข้อ 4(1) และการเก็บเท่าที่จำเป็นตามมาตรา 22'],
    ['5', '8.7, 8.1', 'ยังไม่มีมาตรการป้องกันมัลแวร์และควบคุมเครื่องปลายทางที่ตรวจสอบได้', 'กระทบหลักป้องกันหลายชั้นตามข้อ 4(5)'],
    ['6', '5.1, 5.37', 'ยังไม่มีนโยบายความมั่นคงปลอดภัยสารสนเทศที่ผู้บริหารลงนาม', 'ขัดข้อ 4(2) ซึ่งบังคับให้มีมาตรการเชิงองค์กร'],
  ], { align: [C, null, null, null] }))

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 2 การแม็ป ══
children.push(EYEBROW('MAPPING'), H('2. การแม็ปข้อกฎหมายกับมาตรการ Annex A', HeadingLevel.HEADING_1, { before: 0 }))
children.push(P(
  'ประกาศ คคส. พ.ศ. 2565 กำหนดมาตรฐานขั้นต่ำไว้ในข้อ 4 ถึง 7 ' +
  'ตารางนี้แสดงว่าแต่ละข้อของกฎหมายมีมาตรการ ISO รองรับข้อใดบ้าง และสถานะปัจจุบันของกลุ่มมาตรการนั้น'))

const clauses = [
  ['4(2)', 'มาตรการเชิงองค์กร เทคนิค และกายภาพ', ['5.1', '5.2', '5.3', '5.4']],
  ['4(3)', 'วงจร ระบุ–ป้องกัน–ตรวจจับ–เผชิญเหตุ–ฟื้นฟู', ['5.7', '5.24', '5.25', '5.26', '5.27', '5.29', '5.30', '8.8', '8.15', '8.16']],
  ['4(4)', 'ธำรง CIA ตามระดับความเสี่ยง', ['8.13', '8.14', '8.24', '8.6']],
  ['4(5)', 'ครอบคลุมทุกส่วนประกอบ ป้องกันหลายชั้น', ['8.1', '8.20', '8.21', '8.22', '8.25', '8.27', '8.28']],
  ['4(6)(ก)', 'พิสูจน์ตัวตนและกำหนดสิทธิ', ['5.15', '5.16', '5.17', '8.2', '8.3', '8.5']],
  ['4(6)(ข)', 'บริหารสิทธิผู้ใช้และทบทวนสิทธิ', ['5.16', '5.18', '8.2', '6.5']],
  ['4(6)(ค)', 'หน้าที่ผู้ใช้', ['5.10', '6.2', '7.7', '8.1']],
  ['4(6)(ง)', 'บันทึกตรวจสอบย้อนหลัง', ['8.15', '8.16', '8.17', '5.28']],
  ['4(7)', 'ความตระหนักรู้', ['6.3', '5.1']],
  ['ข้อ 5', 'ทบทวนมาตรการ', ['5.35', '5.36']],
  ['ข้อ 6', 'ผู้ประมวลผลข้อมูลและ DPA', ['5.19', '5.20', '5.21', '5.22', '5.23']],
]
children.push(table([1100, 2900, 2200, 2200],
  ['ข้อกฎหมาย', 'สาระ', 'Annex A ที่รองรับ', 'สถานะกลุ่ม'],
  clauses.map(([no, topic, codes]) => {
    const set = controls.filter(c => codes.includes(c.code))
    const impl = set.filter(c => c.defaultStatus === 'implemented').length
    const part = set.filter(c => c.defaultStatus === 'partial').length
    const gap = set.filter(c => c.defaultStatus === 'gap').length
    const label = gap > set.length / 2 ? 'ต้องเร่งดำเนินการ' : impl >= set.length / 2 ? 'อยู่ในเกณฑ์ดี' : 'ต้องปรับปรุง'
    const color = gap > set.length / 2 ? ACCENT : impl >= set.length / 2 ? GREEN : AMBER
    return [no, topic, codes.join(', '), { t: `${label} (${impl}/${part}/${gap})`, bold: true, color }]
  }), { align: [C, null, null, null] }))
children.push(P('ตัวเลขในวงเล็บคือ นำมาใช้แล้ว / บางส่วน / ยังไม่ดำเนินการ ตามลำดับ', { italic: true, color: MUTED, size: 18 }))

children.push(H('ข้อสังเกตด้านระบบจัดเก็บข้อมูล (ISO/IEC 27040)', HeadingLevel.HEADING_2))
children.push(P(
  'เนื่องจากขอบเขต ISMS ครอบคลุมทั้งเอกสารกระดาษและระบบคลาวด์ จึงต้องใช้ ISO/IEC 27040:2015 ' +
  'เป็นแนวปฏิบัติเชิงลึกของมาตรการ 7.10, 7.14, 8.10, 8.11, 8.13 และ 8.24 ประเด็นที่ยังเป็นช่องว่าง'))
children.push(
  BULLET('ยังไม่มีทะเบียนสื่อบันทึกข้อมูลและมาตรการควบคุมตาม control 7.10'),
  BULLET('ยังไม่มีขั้นตอนล้างข้อมูลสื่อ 3 ระดับ Clear / Purge / Destruct และไม่มีใบรับรองการทำลาย ซึ่ง 27040 ระบุว่าต้องมีก่อนนำอุปกรณ์กลับมาใช้ใหม่ กำจัด หรือคืนอุปกรณ์เช่า'),
  BULLET('การเข้ารหัสขณะจัดเก็บพึ่งพาผู้ให้บริการคลาวด์ทั้งหมด และยังไม่มีนโยบายบริหารกุญแจที่แยกหน้าที่ผู้ถือกุญแจออกจากผู้ดูแลระบบจัดเก็บ'),
  BULLET('ยังไม่ได้ตรวจสอบการแยกข้อมูลผู้เช่า (secure multi-tenancy) ของผู้ให้บริการที่ใช้อยู่'),
)

children.push(new Paragraph({ children: [new PageBreak()] }))

// ══ 3 SoA รายมาตรการ ══
children.push(EYEBROW('STATEMENT OF APPLICABILITY'), H('3. ทะเบียนมาตรการรายข้อ', HeadingLevel.HEADING_1, { before: 0 }))
children.push(P(
  'ตารางต่อไปนี้คือเอกสารแสดงการบังคับใช้ฉบับเต็ม 93 มาตรการ ' +
  'ช่องเหตุผลเป็นผลประเมินเบื้องต้นจากสิ่งที่ระบบทำได้จริง DPO ต้องยืนยันและเติมหลักฐานรายมาตรการในระบบ',
  { color: MUTED, size: 19 }))

for (const key of ['organizational', 'people', 'physical', 'technological']) {
  const set = controls.filter(c => c.category === key)
  children.push(H(`${CAT_LABEL[key]} (${set.length} มาตรการ)`, HeadingLevel.HEADING_2))
  children.push(table([700, 2000, 1000, 1500, 3200],
    ['รหัส', 'มาตรการ', 'ข้อ กม.', 'สถานะ', 'เหตุผลและหลักฐาน'],
    set.map(c => [
      c.code, c.title, c.t0028 || '—',
      { t: ST_LABEL[c.defaultStatus], bold: true, color: ST_COLOR[c.defaultStatus] },
      c.defaultNote,
    ]), { align: [null, null, null, null, null], size: 15 }))
}

// ══ 4 แผนจัดการ ══
children.push(new Paragraph({ children: [new PageBreak()] }))
children.push(EYEBROW('RISK TREATMENT PLAN'), H('4. แผนจัดการความเสี่ยงเบื้องต้น', HeadingLevel.HEADING_1, { before: 0 }))
children.push(P(
  'ตามข้อ 6.1.3 มาตรการที่ยังไม่ได้ดำเนินการทุกข้อต้องมีแผนจัดการรองรับ ' +
  'พร้อมระบุผู้รับผิดชอบและกำหนดเวลา และเจ้าของความเสี่ยงต้องอนุมัติความเสี่ยงคงเหลือ'))
children.push(table([700, 1600, 3300, 1400, 1400],
  ['ลำดับ', 'Control', 'สิ่งที่ต้องดำเนินการ', 'ผู้รับผิดชอบ', 'กำหนดเสร็จ'],
  [
    ['1', '5.1, 5.37', 'จัดทำนโยบายความมั่นคงปลอดภัยสารสนเทศและขั้นตอนปฏิบัติงาน เสนอผู้บริหารลงนาม', 'DPO / IT', 'ไตรมาส 4/2569'],
    ['2', '8.13, 5.30', 'กำหนดรอบสำรองข้อมูล ทดสอบกู้คืน และกำหนด RTO/RPO', 'IT', 'ไตรมาส 4/2569'],
    ['3', '5.20, 5.23', 'จัดทำ DPA กับผู้ให้บริการคลาวด์ทุกราย และประเมินการโอนข้อมูลไปต่างประเทศตามมาตรา 28', 'DPO / จัดซื้อ', 'ไตรมาส 4/2569'],
    ['4', '5.24–5.27', 'จัดทำแผนเผชิญเหตุละเมิดข้อมูล ตั้งทีมรับผิดชอบ และซ้อมแผนอย่างน้อยปีละครั้ง', 'DPO / IT', 'ไตรมาส 1/2570'],
    ['5', '7.14, 8.10', 'จัดทำขั้นตอนล้างข้อมูลสื่อตาม ISO/IEC 27040 และตั้งการลบอัตโนมัติเมื่อครบกำหนดเก็บ', 'IT', 'ไตรมาส 1/2570'],
    ['6', '8.7, 8.1', 'กำหนดมาตรการป้องกันมัลแวร์และควบคุมเครื่องปลายทาง', 'IT', 'ไตรมาส 1/2570'],
    ['7', '5.18, 6.5', 'กำหนดรอบทบทวนสิทธิ์ทุก 6 เดือน และขั้นตอนถอนสิทธิ์เมื่อพ้นสภาพ', 'IT / HR', 'ไตรมาส 1/2570'],
    ['8', '8.5', 'เพิ่มการยืนยันตัวตนหลายปัจจัยสำหรับบัญชีที่มีสิทธิ์สูง', 'IT', 'ไตรมาส 2/2570'],
    ['9', '5.35', 'จัดให้มีการตรวจประเมินภายในตามข้อ 9.2 อย่างน้อยปีละครั้ง', 'DPO', 'ไตรมาส 2/2570'],
  ], { align: [C, null, null, null, null] }))

// ══ 5 ข้อจำกัด ══
children.push(EYEBROW('LIMITATIONS'), H('5. ข้อจำกัดของเอกสารฉบับนี้', HeadingLevel.HEADING_1))
children.push(
  BULLET('สถานะรายมาตรการเป็นผลประเมินเบื้องต้นจากสิ่งที่ระบบ PDPA Manager ทำได้จริงและผ่านการทดสอบแล้ว มิใช่ผลการตรวจประเมินอย่างเป็นทางการตามข้อ 9.2'),
  BULLET('มาตรการหมวด 6 บุคลากร และหมวด 7 กายภาพ ประเมินจากข้อมูลใน RoPA เป็นหลัก ยังไม่ได้ตรวจสอบหน้างานจริง จึงอาจคลาดเคลื่อน'),
  BULLET('เอกสารนี้ยังไม่ครบองค์ประกอบของ ISMS ตามข้อ 4 ถึง 10 ยังขาดขอบเขต ISMS ที่อนุมัติแล้ว วิธีประเมินความเสี่ยง วัตถุประสงค์ด้านความมั่นคง โปรแกรมตรวจประเมินภายใน และบันทึกการทบทวนฝ่ายบริหาร'),
  BULLET('ยังไม่มีทะเบียนความเสี่ยง (risk register) ที่ระบุทรัพย์สิน ภัยคุกคาม ช่องโหว่ โอกาสเกิด และผลกระทบตาม ISO/IEC 27005 ซึ่งเป็นที่มาที่ถูกต้องของการเลือกมาตรการ'),
  BULLET('การรับรอง ISO/IEC 27001 ต้องผ่านหน่วยรับรองที่ได้รับการรับรองระบบงาน เอกสารนี้ใช้เพื่อเตรียมความพร้อมภายในเท่านั้น'),
)

children.push(P(
  'หมายเหตุ: การอ้างอิงข้อกำหนดและรหัสมาตรการในเอกสารฉบับนี้จัดทำเพื่อประกอบการพิจารณาภายใน ' +
  'ควรให้ผู้ตรวจประเมินหรือที่ปรึกษาที่มีคุณวุฒิตรวจทานก่อนใช้อ้างอิงต่อหน่วยรับรอง',
  { italic: true, color: MUTED, size: 18, before: 200 }))

children.push(new Paragraph({ spacing: { before: 450 }, children: [] }))
children.push(table([2800, 2800, 2800],
  ['ผู้จัดทำ', 'ผู้ทบทวน', 'ผู้อนุมัติ'],
  [
    [['', '', 'ลงชื่อ ..........................'], ['', '', 'ลงชื่อ ..........................'], ['', '', 'ลงชื่อ ..........................']],
    ['DPO / วันที่ ................', 'ผู้จัดการฝ่าย IT / วันที่ ................', 'ผู้บริหารสูงสุด / วันที่ ................'],
  ]))

const doc = new Document({
  creator: 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล — R&B Food Supply PCL',
  title: 'เอกสารแสดงการบังคับใช้มาตรการควบคุม (Statement of Applicability)',
  description: 'ISO/IEC 27001:2022 Annex A แม็ปกับประกาศ คคส. พ.ศ. 2565 ตามมาตรา 37(1) PDPA',
  numbering: {
    config: [{
      reference: 'dash',
      levels: [{
        level: 0, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 400, hanging: 200 } } },
      }],
    }],
  },
  styles: { default: { document: { run: { font: FONT, size: 20, color: INK } } } },
  sections: [{
    properties: { page: { margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } },
    headers: {
      default: new Header({ children: [new Paragraph({
        alignment: AlignmentType.RIGHT,
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE } },
        children: [new TextRun({ text: 'R&B Food Supply PCL — Statement of Applicability v1.0', font: FONT, size: 15, color: MUTED })],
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
  console.log(`controls=93 pct=${pct}% implemented=${counts.implemented} partial=${counts.partial} gap=${counts.gap} na=${counts.na}`)
})
