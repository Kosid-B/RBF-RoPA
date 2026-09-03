/* บันทึกข้อความขอจัดทำข้อตกลงประมวลผลข้อมูลส่วนบุคคล (DPA) — RBF */
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
  Header, Footer, PageNumber, LevelFormat,
} = require('docx')

const OUT = path.join('D:', 'RBF_PDPA', 'RBF-บันทึกขอจัดทำ-DPA-ผู้ประมวลผล.docx')
const FONT = 'Tahoma'
const INK = '111111', MUTED = '5A5A5A', ACCENT = 'CC1E1E'
const RULE = 'D0D0D0', HEAD_BG = 'F2F2F2'

const P = (t, o = {}) => new Paragraph({
  spacing: { after: o.after ?? 130, line: 320 },
  children: [new TextRun({ text: t, font: FONT, size: o.size ?? 20, bold: o.bold, italics: o.italic, color: o.color ?? INK })],
})
const H = (t, lv, o = {}) => new Paragraph({
  heading: lv, spacing: { before: o.before ?? 300, after: 130 },
  children: [new TextRun({ text: t, font: FONT, bold: true, color: INK, size: lv === HeadingLevel.HEADING_1 ? 26 : 21 })],
})
const BULLET = t => new Paragraph({
  numbering: { reference: 'dash', level: 0 }, spacing: { after: 80, line: 300 },
  children: [new TextRun({ text: t, font: FONT, size: 19, color: INK })],
})
function cell(text, w, o = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    shading: o.head ? { type: ShadingType.CLEAR, fill: HEAD_BG, color: 'auto' } : undefined,
    margins: { top: 70, bottom: 70, left: 100, right: 100 },
    children: (Array.isArray(text) ? text : [text]).map(t => new Paragraph({
      alignment: o.align, spacing: { after: 0, line: 260 },
      children: [new TextRun({
        text: String(t), font: FONT, size: o.size ?? 16,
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
          { align: al[i], bold: typeof c === 'object' && !Array.isArray(c) && c.bold, color: typeof c === 'object' && !Array.isArray(c) ? c.color : undefined })),
      })),
    ],
  })
}
const C = AlignmentType.CENTER

const children = []

children.push(
  new Paragraph({ spacing: { after: 0 }, children: [
    new TextRun({ text: 'บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)', font: FONT, size: 18, color: MUTED }),
  ]}),
  new Paragraph({ spacing: { after: 320 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: INK } }, children: [
    new TextRun({ text: 'สำนักงานเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล', font: FONT, size: 15, color: MUTED, characterSpacing: 40 }),
  ]}),
  new Paragraph({ spacing: { after: 200 }, alignment: AlignmentType.CENTER, children: [
    new TextRun({ text: 'บันทึกข้อความ', font: FONT, size: 34, bold: true, color: INK }),
  ]}),
)

children.push(table([1700, 6700], null, [
  ['ที่', 'DPO 2569/002'],
  ['วันที่', '3 กันยายน 2569'],
  ['เรื่อง', { t: 'ขออนุมัติจัดทำข้อตกลงประมวลผลข้อมูลส่วนบุคคลกับผู้ให้บริการภายนอก', bold: true }],
  ['เรียน', 'ผู้จัดการฝ่ายจัดซื้อ และผู้บริหารสูงสุด'],
  ['จาก', 'เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (DPO)'],
  ['อ้างถึง', 'ประกาศคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2565 ข้อ 6 · พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 ม.37 และ ม.40'],
].map(x => [{ t: x[0], bold: true }, x[1]])))

children.push(H('1. เรื่องเดิม', HeadingLevel.HEADING_2))
children.push(P(
  'ข้อ 6 ของประกาศคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2565 กำหนดให้ผู้ควบคุมข้อมูลส่วนบุคคล ' +
  'ระบุไว้ในข้อตกลงกับผู้ประมวลผลข้อมูลส่วนบุคคล ให้ผู้ประมวลผลจัดให้มีมาตรการรักษาความมั่นคงปลอดภัย ' +
  'ตามมาตรฐานขั้นต่ำในข้อ 4 และแจ้งเหตุละเมิดข้อมูลส่วนบุคคลให้ผู้ควบคุมข้อมูลทราบ ' +
  'ประกอบกับมาตรา 40 ที่กำหนดหน้าที่ของผู้ประมวลผลข้อมูลส่วนบุคคลไว้โดยตรง'))

children.push(H('2. ข้อเท็จจริง', HeadingLevel.HEADING_2))
children.push(P(
  'จากการตรวจสอบเมื่อวันที่ 3 กันยายน 2569 โดยค้นจากระบบลงนามอิเล็กทรอนิกส์และที่เก็บเอกสารที่เข้าถึงได้ ' +
  'ประกอบกับการยืนยันจากฝ่ายจัดซื้อและเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล พบว่า'))
children.push(BULLET('ยังไม่มีข้อตกลงประมวลผลข้อมูลส่วนบุคคลกับผู้ให้บริการรายใดที่ระบบงานใช้อยู่'))
children.push(BULLET('ยังไม่มีเทมเพลตข้อตกลงมาตรฐานสำหรับใช้กับผู้ให้บริการรายใหม่'))
children.push(BULLET('ยังไม่มีเกณฑ์ประเมินความมั่นคงปลอดภัยของผู้ส่งมอบก่อนเริ่มใช้บริการ'))
children.push(P(
  'ทั้งนี้ ก่อนสรุปรายชื่อผู้ประมวลผล ได้ตรวจสอบว่าผู้ให้บริการแต่ละรายได้รับข้อมูลส่วนบุคคลอะไรบ้างจริง ' +
  'และได้ลดข้อมูลที่ระบบจัดเก็บลงก่อนแล้ว ได้แก่ ตัดชื่อ-นามสกุลออกจากทะเบียนพนักงานและบันทึกการรับทราบ ' +
  'ลบช่องทางติดต่อกลับของผู้ใช้สิทธิคัดค้านทันทีที่แจ้งผลแล้ว และปิดฟีเจอร์ที่ส่งเอกสารออกนอกองค์กร ' +
  'รายชื่อด้านล่างจึงเป็นรายที่ยังคงประมวลผลข้อมูลส่วนบุคคลแทนบริษัทอยู่จริงหลังการลดข้อมูลแล้ว',
  { before: 130 }))

children.push(H('3. ผู้ประมวลผลข้อมูลที่ต้องจัดทำข้อตกลง', HeadingLevel.HEADING_2))
children.push(table([2200, 2600, 3600],
  ['ผู้ให้บริการ', 'บทบาท', 'ข้อมูลส่วนบุคคลที่เกี่ยวข้อง'],
  [
    ['Vercel', 'ผู้ให้บริการโฮสต์ระบบ', 'ข้อมูลทั้งหมดที่ผ่านระบบ รวมถึงคำขอใช้สิทธิและการแจ้งเหตุ'],
    ['Redis Cloud', 'ผู้ให้บริการฐานข้อมูล', 'บัญชีผู้ใช้ ทะเบียนพนักงานแบบแฮช บันทึกการเข้าถึง คำคัดค้าน'],
    ['ที่ปรึกษาผู้พัฒนาระบบ', 'ผู้ประมวลผลตามสัญญาจ้าง', 'ทะเบียนบันทึกรายการประมวลผลและเอกสารประกอบ'],
    [{ t: 'Microsoft', color: MUTED }, { t: 'ผู้ประมวลผลช่วง (ผ่านที่ปรึกษา)', color: MUTED }, { t: 'เอกสารของบริษัทที่จัดเก็บบน SharePoint ของที่ปรึกษา', color: MUTED }],
  ]))
children.push(H('ผู้ให้บริการที่พิจารณาแล้วว่าไม่ต้องจัดทำข้อตกลง', HeadingLevel.HEADING_2))
children.push(P(
  'ผู้ให้บริการปัญญาประดิษฐ์ที่ระบบใช้ประเมินฐานกฎหมาย ได้รับเฉพาะคำอธิบายประเภทข้อมูล ' +
  'เช่นคำว่า หมายเลขประจำตัวประชาชน มิใช่หมายเลขของบุคคลใด จึงไม่ถือเป็นการให้ประมวลผลข้อมูลส่วนบุคคลแทนบริษัท ' +
  'และไม่เกิดหน้าที่ตามข้อ 6'))
children.push(P(
  'ข้อสรุปนี้ตั้งอยู่บนเงื่อนไขว่าฟีเจอร์ประเมินจากเอกสารถูกปิดไว้ ซึ่งดำเนินการแล้วเมื่อวันที่ 3 กันยายน 2569 ' +
  'เนื่องจากฟีเจอร์ดังกล่าวส่งเนื้อหาไฟล์ที่ผู้ใช้อัปโหลดออกไปทั้งฉบับ ' +
  'หากเปิดใช้อีกครั้ง ต้องจัดทำข้อตกลงกับผู้ให้บริการรายนี้ก่อน',
  { bold: true, before: 120 }))
children.push(P(
  'หมายเหตุ หากบริษัทนำระบบลงนามอิเล็กทรอนิกส์มาใช้ ต้องเพิ่มผู้ให้บริการรายนั้นในรายการนี้ด้วย ' +
  'เนื่องจากระบบดังกล่าวเก็บชื่อ อีเมล ลายมือชื่อ และหมายเลขไอพีของผู้ลงนาม',
  { italic: true, color: MUTED, size: 18, before: 120 }))

children.push(H('4. สาระสำคัญที่ข้อตกลงต้องมี', HeadingLevel.HEADING_2))
children.push(table([700, 4200, 3500],
  ['ข้อ', 'สาระ', 'ที่มา'],
  [
    ['1', 'ประมวลผลได้เฉพาะตามคำสั่งของผู้ควบคุมข้อมูลเท่านั้น', 'ม.40 (1)'],
    ['2', 'จัดให้มีมาตรการรักษาความมั่นคงปลอดภัยตามมาตรฐานขั้นต่ำ', 'ข้อ 6 ประกอบข้อ 4'],
    ['3', 'แจ้งเหตุละเมิดข้อมูลส่วนบุคคลให้ผู้ควบคุมข้อมูลทราบทันที', 'ข้อ 6 · ม.40 (2)'],
    ['4', 'จัดทำและเก็บบันทึกรายการกิจกรรมการประมวลผล', 'ม.40 (3)'],
    ['5', 'เงื่อนไขการใช้ผู้ประมวลผลช่วง ต้องได้รับอนุญาตเป็นหนังสือ', 'ม.40 วรรคสาม'],
    ['6', 'การลบหรือส่งคืนข้อมูลเมื่อสิ้นสุดสัญญา', 'ม.37 (3)'],
    ['7', 'สิทธิของบริษัทในการตรวจสอบการปฏิบัติตามข้อตกลง', 'ข้อ 6'],
    ['8', 'เงื่อนไขการโอนข้อมูลไปต่างประเทศ หากผู้ให้บริการอยู่ต่างประเทศ', 'ม.28 · ม.29'],
  ], { align: [C, null, null] }))
children.push(P(
  'ข้อ 8 มีความสำคัญเป็นพิเศษ เนื่องจากผู้ให้บริการทั้งสามรายแรกมีที่ตั้งและประมวลผลข้อมูลอยู่นอกราชอาณาจักร ' +
  'การใช้บริการโดยไม่มีมาตรการคุ้มครองที่เพียงพอตามมาตรา 28 เป็นความเสี่ยงที่บันทึกไว้ในทะเบียนความเสี่ยงรายการ R-09 แล้ว',
  { before: 130 }))

children.push(H('5. ผลกระทบหากไม่ดำเนินการ', HeadingLevel.HEADING_2))
children.push(BULLET('บริษัทไม่อาจพิสูจน์ได้ว่าได้จัดมาตรการที่เหมาะสมตามมาตรา 37 (1) ซึ่งเป็นหน้าที่ที่ผู้ควบคุมข้อมูลต้องพิสูจน์เอง'))
children.push(BULLET('หากผู้ให้บริการเกิดเหตุละเมิดข้อมูล บริษัทอาจไม่ทราบเหตุภายในเวลาที่ต้องแจ้งสำนักงานตามมาตรา 37 (4) คือ 72 ชั่วโมง'))
children.push(BULLET('เป็นข้อบกพร่องที่ตรวจพบได้ทันทีในการตรวจประเมิน เนื่องจากทะเบียนบันทึกรายการประมวลผลระบุผู้รับข้อมูลไว้ชัดเจน'))

children.push(H('6. ข้อเสนอเพื่อพิจารณา', HeadingLevel.HEADING_2))
children.push(table([600, 4600, 1600, 1600],
  ['ลำดับ', 'การดำเนินการ', 'ผู้รับผิดชอบ', 'กำหนดแล้วเสร็จ'],
  [
    ['1', 'จัดทำเทมเพลตข้อตกลงประมวลผลข้อมูลมาตรฐานตามสาระในข้อ 4', 'DPO / ฝ่ายกฎหมาย', 'ภายใน 30 วัน'],
    ['2', 'ตรวจสอบว่าผู้ให้บริการมีข้อตกลงมาตรฐานของตนที่ใช้แทนได้หรือไม่', 'ฝ่ายจัดซื้อ', 'ภายใน 30 วัน'],
    ['3', 'ลงนามข้อตกลงกับผู้ให้บริการทั้งสามราย', 'ฝ่ายจัดซื้อ', 'ไตรมาส 4/2569'],
    ['4', 'กำหนดเกณฑ์ประเมินผู้ส่งมอบก่อนเริ่มใช้บริการรายใหม่', 'ฝ่ายจัดซื้อ / DPO', 'ไตรมาส 4/2569'],
    ['5', 'บันทึกผลในเอกสารแสดงการบังคับใช้มาตรการ 5.19 และ 5.20', 'DPO', 'เมื่อดำเนินการแล้วเสร็จ'],
  ], { align: [C, null, null, null] }))

children.push(P(
  'จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติ',
  { before: 300, after: 500 }))

children.push(table([2800, 2800, 2800], null, [
  [{ t: 'ผู้เสนอ', bold: true }, { t: 'ผู้พิจารณา', bold: true }, { t: 'ผู้อนุมัติ', bold: true }],
  ['', '', ''],
  ['ลงชื่อ ....................', 'ลงชื่อ ....................', 'ลงชื่อ ....................'],
  ['เจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล', 'ผู้จัดการฝ่ายจัดซื้อ', 'ผู้บริหารสูงสุด'],
  ['วันที่ ............', 'วันที่ ............', 'วันที่ ............'],
], { align: [C, C, C] }))

const doc = new Document({
  creator: 'สำนักงานคุ้มครองข้อมูลส่วนบุคคล — R&B Food Supply PCL',
  title: 'บันทึกข้อความ ขออนุมัติจัดทำข้อตกลงประมวลผลข้อมูลส่วนบุคคล',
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
        children: [new TextRun({ text: 'DPO 2569/002 — ขออนุมัติจัดทำ DPA', font: FONT, size: 15, color: MUTED })],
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
})
