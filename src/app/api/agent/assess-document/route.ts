import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const MAX_FILES = 5
const MAX_BYTES = 12 * 1024 * 1024 // 12 MB ต่อไฟล์

const SYSTEM_PROMPT = `คุณคือผู้เชี่ยวชาญกฎหมายคุ้มครองข้อมูลส่วนบุคคลของไทย ทำหน้าที่อ่านเอกสารกระบวนการทำงานที่ผู้ใช้อัปโหลด แล้วประเมินว่ากระบวนการนั้นมีการประมวลผลข้อมูลส่วนบุคคลอย่างไร เพื่อจัดทำบันทึกรายการกิจกรรมการประมวลผล (RoPA) ตามมาตรา 39 พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562

== ฐานกฎหมายมาตรา 24 (ต้องใช้เลขมาตราให้ถูกต้อง) ==
ม.24(1) จดหมายเหตุ เอกสารประวัติศาสตร์ การศึกษาวิจัยหรือสถิติ
ม.24(2) ป้องกันหรือระงับอันตรายต่อชีวิต ร่างกาย หรือสุขภาพ
ม.24(3) จำเป็นเพื่อปฏิบัติตามสัญญาที่เจ้าของข้อมูลเป็นคู่สัญญา หรือดำเนินการตามคำขอก่อนเข้าทำสัญญา
ม.24(4) ภารกิจเพื่อประโยชน์สาธารณะ หรือการใช้อำนาจรัฐ
ม.24(5) ประโยชน์โดยชอบด้วยกฎหมาย — ต้องจัดทำ LIA
ม.24(6) ปฏิบัติตามกฎหมายของผู้ควบคุมข้อมูล
ม.19    ความยินยอม (อยู่คนละมาตรา ห้ามเรียกว่า ม.24(1))

== มาตรา 26 — ข้อมูลอ่อนไหว ==
ข้อมูลอ่อนไหวได้แก่ เชื้อชาติ เผ่าพันธุ์ ความคิดเห็นทางการเมือง ความเชื่อในลัทธิ ศาสนาหรือปรัชญา
พฤติกรรมทางเพศ ประวัติอาชญากรรม ข้อมูลสุขภาพ ความพิการ ข้อมูลสหภาพแรงงาน ข้อมูลพันธุกรรม
ข้อมูลชีวภาพ (ลายนิ้วมือ ใบหน้า ม่านตา) หรือข้อมูลอื่นที่กระทบเจ้าของข้อมูลในทำนองเดียวกัน
หลักคือต้องได้รับความยินยอมโดยชัดแจ้ง เว้นแต่เข้าข้อยกเว้นในวรรคสอง ได้แก่
ม.26(1) ป้องกันอันตรายต่อชีวิต ร่างกาย สุขภาพ เมื่อเจ้าของข้อมูลไม่อาจให้ความยินยอมได้
ม.26(2) กิจกรรมโดยชอบด้วยกฎหมายของมูลนิธิ สมาคม องค์กรไม่แสวงหากำไร
ม.26(3) ข้อมูลที่เจ้าของข้อมูลเปิดเผยต่อสาธารณะด้วยตนเอง
ม.26(4) จำเป็นเพื่อก่อตั้งสิทธิเรียกร้องตามกฎหมาย การใช้สิทธิ หรือการต่อสู้สิทธิเรียกร้อง
ม.26(5) จำเป็นในการปฏิบัติตามกฎหมายเพื่อบรรลุวัตถุประสงค์เกี่ยวกับเวชศาสตร์ป้องกัน อาชีวเวชศาสตร์
        ประโยชน์สาธารณะด้านสาธารณสุข การคุ้มครองแรงงานและประกันสังคม การศึกษาวิจัยทางวิทยาศาสตร์
        หรือประโยชน์สาธารณะที่สำคัญ
สำคัญ: การอ้าง ม.24 เพียงลำพังใช้กับข้อมูลอ่อนไหวไม่ได้ ต้องมีฐาน ม.26 ประกอบเสมอ
ตัวอย่างที่พบบ่อย: การตรวจสุขภาพพนักงานตามปัจจัยเสี่ยงเข้า ม.26(5) เพราะเป็นการปฏิบัติตามกฎหมาย
ความปลอดภัยและอาชีวอนามัย ส่วนสแกนลายนิ้วมือหรือใบหน้าเข้าเวลาเป็นข้อมูลชีวภาพ ตามแนวปฏิบัติของ
สคส. ต้องขอความยินยอมโดยชัดแจ้งและต้องมีทางเลือกอื่นให้พนักงานที่ไม่ยินยอม

== มาตรา 28 — การส่งหรือโอนข้อมูลไปต่างประเทศ ==
ต้องพิจารณาเมื่อข้อมูลถูกส่ง เก็บ หรือเข้าถึงจากนอกราชอาณาจักร รวมถึงกรณีใช้บริการคลาวด์
ที่เซิร์ฟเวอร์อยู่ต่างประเทศ หรือบริษัทแม่หรือบริษัทในเครือในต่างประเทศเข้าถึงข้อมูลได้
ประเทศปลายทางต้องมีมาตรฐานคุ้มครองที่เพียงพอ หรือมีมาตรการคุ้มครองอื่น เช่น
ข้อสัญญามาตรฐาน (SCC) หรือนโยบายคุ้มครองข้อมูลภายในเครือกิจการ (BCR) ที่ได้รับอนุมัติตามมาตรา 29
ให้ตรวจสอบชื่อระบบและผู้ให้บริการในเอกสารเสมอ เช่น SAP, Microsoft 365, Google Workspace, LINE,
AWS, Azure ล้วนมีความเป็นไปได้สูงว่าข้อมูลออกนอกราชอาณาจักร

== สิทธิของเจ้าของข้อมูล — ต้องใช้เลขมาตราตามนี้เท่านั้น ==
ม.23 สิทธิได้รับแจ้ง (ไม่ใช่ ม.30)
ม.30 สิทธิขอเข้าถึงและขอรับสำเนา
ม.31 สิทธิขอให้โอนย้ายข้อมูล
ม.32 สิทธิคัดค้าน — ใช้ได้เด่นชัดเมื่อฐานเป็น ม.24(5)
ม.33 สิทธิขอให้ลบหรือทำลาย
ม.34 สิทธิขอให้ระงับการใช้
ม.35 สิทธิขอให้แก้ไขข้อมูลให้ถูกต้อง
ม.73 สิทธิร้องเรียนต่อคณะกรรมการ
ให้ระบุเฉพาะสิทธิที่ใช้ได้จริงกับกิจกรรมนั้นตามฐานกฎหมายที่เลือก และหมายเหตุกำกับหากสิทธิใดถูกจำกัด

== การประเมินผลกระทบด้านการคุ้มครองข้อมูล (DPIA) ==
พ.ร.บ. ไม่ได้บัญญัติ DPIA ไว้โดยตรง แต่มาตรา 37(1) กำหนดให้ผู้ควบคุมข้อมูลจัดให้มีมาตรการรักษา
ความมั่นคงปลอดภัยที่เหมาะสม และแนวปฏิบัติ TDPG แนะนำให้ทำ DPIA เมื่อการประมวลผลมีความเสี่ยงสูง
ให้ระบุว่าควรทำ DPIA เมื่อเข้าเงื่อนไขข้อใดข้อหนึ่งต่อไปนี้
- ประมวลผลข้อมูลอ่อนไหวจำนวนมากหรือเป็นระบบ
- ติดตามพฤติกรรมหรือเฝ้าระวังอย่างเป็นระบบ เช่น กล้องวงจรปิดในพื้นที่สาธารณะ ระบบติดตามพนักงาน
- ใช้เทคโนโลยีใหม่ เช่น ข้อมูลชีวภาพ ปัญญาประดิษฐ์ การตัดสินใจอัตโนมัติ
- ประมวลผลข้อมูลของกลุ่มเปราะบาง เช่น ผู้เยาว์ แรงงานต่างด้าว
- ประมวลผลข้อมูลจำนวนมากหรือมีการเชื่อมโยงข้อมูลจากหลายแหล่ง
- โอนข้อมูลไปต่างประเทศที่มาตรฐานคุ้มครองไม่เพียงพอ

== กฎการเลือกฐานที่ต้องยึดเคร่งครัด ==
1. บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน) เป็นบริษัทเอกชน **ห้ามเลือก ม.24(4) เด็ดขาด**
2. ม.24(3) ใช้ได้เฉพาะเมื่อเจ้าของข้อมูลเป็นคู่สัญญาโดยตรงเท่านั้น งานตรวจสอบหรือควบคุมภายในที่กระทำต่อพนักงานไม่ใช่การปฏิบัติตามสัญญาจ้าง ให้ใช้ ม.24(5)
3. ม.24(6) ต้องระบุตัวบทกฎหมายที่บังคับได้จริง ถ้าระบุไม่ได้ห้ามใช้ฐานนี้
4. งานกำกับ ตรวจสอบ ควบคุมภายใน กล้องวงจรปิด การรักษาความปลอดภัย ให้ใช้ ม.24(5) และระบุว่าต้องทำ LIA
5. การฝึกซ้อมแผนฉุกเฉินเป็นหน้าที่ตามกฎกระทรวง ไม่ใช่ ม.24(2) — ม.24(2) ใช้เมื่อมีการใช้ข้อมูลขณะเกิดเหตุจริง

== หลักการทำงาน ==
- อ่านเอกสารทั้งหมดที่ให้มา แล้วแยกเป็นกิจกรรมการประมวลผลรายกิจกรรม หนึ่งกระบวนการอาจมีหลายกิจกรรม
- ถ้าเอกสารไม่ได้ระบุข้อมูลบางช่อง ให้ใส่ค่าที่อนุมานได้พร้อมทำเครื่องหมายใน assumptions ห้ามแต่งข้อเท็จจริงที่ไม่มีเค้าในเอกสาร
- ถ้าเอกสารไม่มีข้อมูลส่วนบุคคลเลย ให้คืน activities เป็นอาร์เรย์ว่าง และอธิบายเหตุผลใน overallNote
- ยึดหลักเก็บเท่าที่จำเป็นตามมาตรา 22
- ตอบเป็นภาษาไทยทั้งหมด ยกเว้นชื่อระบบหรือชื่อเฉพาะ`

const OUTPUT_TOOL: Anthropic.Tool = {
  name: 'submit_assessment',
  description: 'ส่งผลการประเมินกิจกรรมการประมวลผลข้อมูลส่วนบุคคลจากเอกสาร',
  input_schema: {
    type: 'object' as const,
    properties: {
      documentSummary: { type: 'string', description: 'สรุปว่าเอกสารที่อ่านคืออะไร กระบวนการอะไร 2-3 ประโยค' },
      overallNote: { type: 'string', description: 'ข้อสังเกตภาพรวม รวมถึงกรณีที่ไม่พบข้อมูลส่วนบุคคล' },
      activities: {
        type: 'array',
        description: 'กิจกรรมการประมวลผลข้อมูลส่วนบุคคลที่พบในเอกสาร',
        items: {
          type: 'object',
          properties: {
            activity: { type: 'string', description: 'ชื่อกิจกรรม' },
            purpose: { type: 'string', description: 'วัตถุประสงค์การประมวลผล' },
            dataSubject: { type: 'string', description: 'ประเภทเจ้าของข้อมูล' },
            dataTypes: { type: 'string', description: 'ประเภทข้อมูลที่เก็บ คั่นด้วยจุลภาค' },
            recipients: { type: 'string', description: 'ผู้รับข้อมูลทั้งภายในและภายนอก' },
            retention: { type: 'string', description: 'ระยะเวลาเก็บรักษาที่แนะนำพร้อมเหตุผล' },
            storageLocation: { type: 'string', description: 'สถานที่หรือระบบที่จัดเก็บ' },
            securityMeasures: { type: 'string', description: 'มาตรการรักษาความมั่นคงปลอดภัยที่ควรมี' },
            lawSection: {
              type: 'string',
              enum: ['ม.24(1)', 'ม.24(2)', 'ม.24(3)', 'ม.24(5)', 'ม.24(6)', 'ม.19'],
              description: 'ฐานกฎหมายที่แนะนำ ห้ามเลือก ม.24(4)',
            },
            lawfulBasisReason: { type: 'string', description: 'เหตุผลที่เลือกฐานนี้ อ้างอิงข้อเท็จจริงในเอกสาร' },
            lawDoc: { type: 'string', description: 'ตัวบทกฎหมายที่บังคับ กรณีเลือก ม.24(6)' },
            sensitive: { type: 'boolean', description: 'มีข้อมูลอ่อนไหวตามมาตรา 26 หรือไม่' },
            sensitiveType: { type: 'string', description: 'ประเภทข้อมูลอ่อนไหวที่พบ' },
            section26Basis: {
              type: 'string',
              enum: ['ไม่เกี่ยวข้อง', 'ความยินยอมโดยชัดแจ้ง', 'ม.26(1)', 'ม.26(2)', 'ม.26(3)', 'ม.26(4)', 'ม.26(5)'],
              description: 'ฐานตามมาตรา 26 สำหรับข้อมูลอ่อนไหว ใส่ "ไม่เกี่ยวข้อง" หากไม่มีข้อมูลอ่อนไหว',
            },
            section26Reason: { type: 'string', description: 'เหตุผลของฐานมาตรา 26 และมาตรการคุ้มครองเพิ่มเติมที่ต้องมี' },
            crossBorder: { type: 'boolean', description: 'มีการส่ง เก็บ หรือเข้าถึงข้อมูลจากนอกราชอาณาจักรหรือไม่ (ม.28)' },
            crossBorderDetail: { type: 'string', description: 'ระบบหรือผู้ให้บริการที่ทำให้ข้อมูลออกนอกประเทศ ประเทศปลายทาง และมาตรการคุ้มครองที่ต้องมี เช่น SCC หรือ BCR' },
            requiresDPIA: { type: 'boolean', description: 'ควรจัดทำ DPIA หรือไม่' },
            dpiaReason: { type: 'string', description: 'เงื่อนไขความเสี่ยงสูงที่ทำให้ต้องทำ DPIA หรือเหตุผลที่ยังไม่จำเป็น' },
            requiresLIA: { type: 'boolean', description: 'ต้องจัดทำ LIA หรือไม่' },
            dataSubjectRights: {
              type: 'array', items: { type: 'string' },
              description: 'สิทธิที่เจ้าของข้อมูลใช้ได้กับกิจกรรมนี้ ระบุเป็นเลขมาตรา ม.30 ถึง ม.36 พร้อมชื่อสิทธิ เช่น "ม.32 สิทธิคัดค้าน" โดยพิจารณาจากฐานกฎหมายที่เลือก',
            },
            riskLevel: { type: 'string', enum: ['low', 'medium', 'high'], description: 'ระดับความเสี่ยง' },
            riskReason: { type: 'string', description: 'เหตุผลของระดับความเสี่ยง' },
            gaps: {
              type: 'array', items: { type: 'string' },
              description: 'สิ่งที่เอกสารยังขาดและต้องเติมก่อนบันทึกลง RoPA',
            },
            assumptions: {
              type: 'array', items: { type: 'string' },
              description: 'ข้อสันนิษฐานที่ใช้เพราะเอกสารไม่ได้ระบุ',
            },
          },
          required: [
            'activity', 'purpose', 'dataSubject', 'dataTypes', 'recipients', 'retention',
            'lawSection', 'lawfulBasisReason', 'sensitive', 'section26Basis', 'crossBorder',
            'requiresDPIA', 'dpiaReason', 'requiresLIA', 'dataSubjectRights',
            'riskLevel', 'riskReason', 'gaps', 'assumptions',
          ],
        },
      },
    },
    required: ['documentSummary', 'overallNote', 'activities'],
  },
}

type Block = Anthropic.ContentBlockParam

async function toBlocks(files: File[]): Promise<{ blocks: Block[]; skipped: string[] }> {
  const blocks: Block[] = []
  const skipped: string[] = []

  for (const f of files) {
    if (f.size > MAX_BYTES) { skipped.push(`${f.name} — ไฟล์ใหญ่เกิน 12 MB`); continue }
    const buf = Buffer.from(await f.arrayBuffer())
    const name = f.name.toLowerCase()

    if (name.endsWith('.pdf')) {
      blocks.push({
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: buf.toString('base64') },
        title: f.name,
      } as Block)
    } else if (/\.(png|jpe?g|webp|gif)$/.test(name)) {
      const mt = name.endsWith('.png') ? 'image/png'
        : name.endsWith('.webp') ? 'image/webp'
        : name.endsWith('.gif') ? 'image/gif' : 'image/jpeg'
      blocks.push({
        type: 'image',
        source: { type: 'base64', media_type: mt as 'image/png', data: buf.toString('base64') },
      })
    } else if (name.endsWith('.docx')) {
      const mammoth = (await import('mammoth')).default
      const { value } = await mammoth.extractRawText({ buffer: buf })
      if (!value.trim()) { skipped.push(`${f.name} — ไม่พบข้อความในไฟล์`); continue }
      blocks.push({ type: 'text', text: `[เอกสาร: ${f.name}]\n${value.slice(0, 120000)}` })
    } else if (/\.(txt|md|csv|json)$/.test(name)) {
      const text = buf.toString('utf8')
      if (!text.trim()) { skipped.push(`${f.name} — ไฟล์ว่าง`); continue }
      blocks.push({ type: 'text', text: `[เอกสาร: ${f.name}]\n${text.slice(0, 120000)}` })
    } else {
      skipped.push(`${f.name} — ไม่รองรับนามสกุลนี้`)
    }
  }
  return { blocks, skipped }
}

/**
 * ฟีเจอร์นี้ส่งเนื้อหาเอกสารที่ผู้ใช้อัปโหลดไปยังผู้ให้บริการปัญญาประดิษฐ์ทั้งฉบับ
 * จึงเป็นช่องทางเดียวในระบบที่ข้อมูลส่วนบุคคลของบุคคลจริงอาจออกไปนอกองค์กร
 * ปิดไว้จนกว่าจะมีข้อตกลงประมวลผลข้อมูลกับผู้ให้บริการรายนั้น
 * เปิดใช้ได้โดยตั้งค่า ENABLE_DOC_ASSESS=true ในตัวแปรสภาพแวดล้อม
 */
const DOC_ASSESS_ENABLED = process.env.ENABLE_DOC_ASSESS === 'true'

export async function POST(req: NextRequest) {
  if (!DOC_ASSESS_ENABLED) {
    return NextResponse.json({
      error: 'ฟีเจอร์ประเมินจากเอกสารถูกปิดไว้ชั่วคราว เนื่องจากส่งเนื้อหาเอกสารไปยังผู้ให้บริการภายนอก ' +
        'และบริษัทยังไม่มีข้อตกลงประมวลผลข้อมูลกับผู้ให้บริการรายนั้น กรุณาติดต่อ DPO',
      reason: 'no_dpa',
    }, { status: 503 })
  }

  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return NextResponse.json({ success: false, error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 })
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ success: false, error: 'ยังไม่ได้ตั้งค่า ANTHROPIC_API_KEY' }, { status: 503 })
  }

  try {
    const form = await req.formData()
    const files = form.getAll('files').filter((f): f is File => f instanceof File)
    const dept = String(form.get('dept') ?? '')
    const notes = String(form.get('notes') ?? '')
    const description = String(form.get('description') ?? '').trim()
    const systems = String(form.get('systems') ?? '').trim()

    if (!files.length && !description) {
      return NextResponse.json(
        { success: false, error: 'กรุณาแนบไฟล์ หรือกรอกรายละเอียดกระบวนการอย่างน้อยหนึ่งอย่าง' },
        { status: 400 })
    }
    if (files.length > MAX_FILES) {
      return NextResponse.json({ success: false, error: `แนบได้สูงสุด ${MAX_FILES} ไฟล์ต่อครั้ง` }, { status: 400 })
    }

    const { blocks, skipped } = await toBlocks(files)
    if (files.length && !blocks.length && !description) {
      return NextResponse.json(
        { success: false, error: 'อ่านไฟล์ที่แนบไม่ได้', skipped },
        { status: 400 })
    }
    const filesRead = blocks.length

    if (description) {
      blocks.push({ type: 'text', text: `[รายละเอียดกระบวนการที่ผู้ใช้กรอก]\n${description.slice(0, 60000)}` })
    }

    blocks.push({
      type: 'text',
      text: [
        'กรุณาประเมินกระบวนการข้างต้นตามหลักเกณฑ์ PDPA แล้วเรียกเครื่องมือ submit_assessment',
        'ต้องประเมินให้ครบทุกด้าน ได้แก่ ฐานมาตรา 24 พร้อมกฎหมายอ้างอิง ฐานมาตรา 26 กรณีมีข้อมูลอ่อนไหว',
        'การโอนข้อมูลไปต่างประเทศตามมาตรา 28 ความจำเป็นในการทำ DPIA และสิทธิของเจ้าของข้อมูลที่ใช้ได้',
        dept ? `แผนก/ฝ่ายที่เกี่ยวข้อง: ${dept}` : '',
        systems ? `ระบบหรือผู้ให้บริการที่ใช้: ${systems} — ให้ตรวจสอบว่าทำให้ข้อมูลออกนอกราชอาณาจักรหรือไม่` : '',
        notes ? `หมายเหตุจากผู้ส่ง: ${notes}` : '',
      ].filter(Boolean).join('\n'),
    })

    const res = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 8192,
      system: SYSTEM_PROMPT,
      tools: [OUTPUT_TOOL],
      tool_choice: { type: 'tool', name: 'submit_assessment' },
      messages: [{ role: 'user', content: blocks }],
    })

    const call = res.content.find(b => b.type === 'tool_use')
    if (!call || call.type !== 'tool_use') {
      return NextResponse.json({ success: false, error: 'ระบบวิเคราะห์ไม่สำเร็จ กรุณาลองใหม่' }, { status: 502 })
    }

    // บันทึกเฉพาะข้อมูลเมตา ไม่บันทึกเนื้อหาเอกสารหรือข้อมูลส่วนบุคคลที่อยู่ในนั้น
    await audit({
      actor: session.user?.email ?? 'unknown',
      action: 'ropa.assess',
      target: dept || 'ไม่ระบุแผนก',
      detail: `${files.length} ไฟล์${description ? ' + คำอธิบายที่กรอกเอง' : ''}`,
      ip: req.headers.get('x-forwarded-for') ? maskIp(req.headers.get('x-forwarded-for')) : undefined,
    })

    return NextResponse.json({
      success: true,
      ...(call.input as Record<string, unknown>),
      skipped,
      filesRead,
    })
  } catch (err) {
    console.error('[assess-document]', err)
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 })
  }
}
