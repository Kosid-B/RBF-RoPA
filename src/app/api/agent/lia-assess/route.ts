import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import Anthropic from '@anthropic-ai/sdk'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import { setLiaAssessment, type LiaAssessment } from '@/lib/lia-store'
import items from '@/data/lia-items.json'
import ropa from '@/data/ropa-data.json'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

/**
 * ฐานการประมวลผลที่ผู้ควบคุมข้อมูลภาคเอกชนเลือกใช้ได้
 * ม.24(4) เป็นภารกิจของรัฐ จึงไม่อยู่ในตัวเลือก และความยินยอมอยู่ที่ ม.19 มิใช่ ม.24(1)
 */
const BASES = ['ม.19', 'ม.24(1)', 'ม.24(2)', 'ม.24(3)', 'ม.24(5)', 'ม.24(6)'] as const

const tool: Anthropic.Tool = {
  name: 'assess_lia',
  description: 'ประเมินฐานการประมวลผลและการทดสอบสามขั้นของ LIA ตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562',
  input_schema: {
    type: 'object' as const,
    properties: {
      purposeAlignment: {
        type: 'string',
        enum: ['aligned', 'partial', 'mismatch'],
        description: 'วัตถุประสงค์ที่ผู้ใช้ระบุ สอดคล้องกับกิจกรรมและประเภทข้อมูลใน RoPA หรือไม่',
      },
      purposeFinding: { type: 'string', description: 'อธิบายความสอดคล้องหรือไม่สอดคล้อง อ้าง ม.21 การใช้นอกวัตถุประสงค์ และ ม.22 เก็บเท่าที่จำเป็น' },
      recommendedBasis: { type: 'string', enum: [...BASES], description: 'ฐานที่ควรใช้จริงสำหรับวัตถุประสงค์นี้' },
      basisReason: { type: 'string', description: 'เหตุผลที่เลือกฐานนี้ และเหตุผลที่ไม่ใช้ฐานอื่นที่ใกล้เคียง' },
      liaRequired: { type: 'boolean', description: 'ต้องจัดทำ LIA หรือไม่ — จำเป็นเมื่อฐานที่ควรใช้คือ ม.24(5) เท่านั้น' },
      sensitiveFlag: { type: 'boolean', description: 'มีข้อมูลอ่อนไหวตาม ม.26 ซึ่งฐาน ม.24 เพียงลำพังใช้ไม่ได้' },
      purposeTest: { type: 'string', description: 'ขั้นที่ 1 ประโยชน์โดยชอบคืออะไร ใครได้ประโยชน์ ชอบด้วยกฎหมายหรือไม่' },
      necessityTest: { type: 'string', description: 'ขั้นที่ 2 จำเป็นต้องใช้ข้อมูลนี้หรือไม่ มีวิธีอื่นที่กระทบน้อยกว่าหรือไม่' },
      balancingTest: { type: 'string', description: 'ขั้นที่ 3 ชั่งน้ำหนักกับสิทธิของเจ้าของข้อมูล ความคาดหมายตามสมควร และผลกระทบที่อาจเกิด' },
      balancingOutcome: {
        type: 'string',
        enum: ['pass', 'conditional', 'fail'],
        description: 'ผ่าน / ผ่านโดยมีเงื่อนไขต้องติดตั้งมาตรการเพิ่ม / ไม่ผ่าน ต้องเปลี่ยนฐานหรือยุติกิจกรรม',
      },
      safeguards: { type: 'array', items: { type: 'string' }, description: 'มาตรการคุ้มครองที่ควรติดตั้ง 3 ถึง 6 ข้อ' },
      objectionChannel: { type: 'string', description: 'ช่องทางที่เจ้าของข้อมูลใช้สิทธิคัดค้านตาม ม.32' },
      dataMinimisation: { type: 'string', description: 'ข้อมูลที่เก็บเกินความจำเป็นตาม ม.22 หากไม่มีให้ระบุว่าไม่พบ' },
      warnings: { type: 'array', items: { type: 'string' }, description: 'ข้อควรระวังทางกฎหมาย' },
      summary: { type: 'string', description: 'ข้อสรุปสำหรับ DPO ไม่เกิน 3 บรรทัด' },
    },
    required: [
      'purposeAlignment', 'purposeFinding', 'recommendedBasis', 'basisReason',
      'liaRequired', 'sensitiveFlag', 'purposeTest', 'necessityTest', 'balancingTest',
      'balancingOutcome', 'safeguards', 'objectionChannel', 'dataMinimisation', 'warnings', 'summary',
    ],
  },
}

const SYSTEM_PROMPT = `คุณเป็นผู้ช่วยเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล (DPO) ของบริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
หน้าที่: ประเมินว่าวัตถุประสงค์ที่ผู้ใช้ระบุ ควรใช้ฐานการประมวลผลใด และหากเป็นฐานประโยชน์โดยชอบด้วยกฎหมาย
ให้ทำการทดสอบสามขั้นของ Legitimate Interests Assessment

เลขมาตราที่ถูกต้อง ห้ามคลาดเคลื่อน:
- ม.19 ความยินยอม — ไม่ใช่ ม.24(1)
- ม.24(1) ป้องกันหรือระงับอันตรายต่อชีวิต ร่างกาย หรือสุขภาพ
- ม.24(2) จำเป็นเพื่อการปฏิบัติตามสัญญา หรือดำเนินการตามคำขอก่อนเข้าทำสัญญา
- ม.24(3) จำเป็นเพื่อประโยชน์สาธารณะหรือปฏิบัติหน้าที่ตามที่รัฐมอบหมาย
- ม.24(4) ภารกิจของรัฐ — บริษัทเอกชนใช้ไม่ได้ ห้ามเสนอ
- ม.24(5) ประโยชน์โดยชอบด้วยกฎหมายของผู้ควบคุมหรือบุคคลอื่น — ต้องทำ LIA และต้องไม่เกินความคาดหมายของเจ้าของข้อมูล
- ม.24(6) ปฏิบัติตามกฎหมายของผู้ควบคุมข้อมูล
- ม.26 ข้อมูลอ่อนไหว ต้องมีฐานตาม ม.26 ต่างหาก ฐาน ม.24 เพียงลำพังใช้ไม่ได้
- ม.21 ห้ามใช้นอกวัตถุประสงค์ที่แจ้งไว้ · ม.22 เก็บเท่าที่จำเป็น · ม.32 สิทธิคัดค้าน

หลักการตัดสิน:
1. ถ้ามีกฎหมายเฉพาะบังคับให้ทำ ให้ใช้ ม.24(6) ไม่ใช่ ม.24(5)
2. ถ้าเจ้าของข้อมูลเป็นคู่สัญญาโดยตรงและกิจกรรมเป็นการปฏิบัติตามสัญญานั้น ให้ใช้ ม.24(2)
3. ฐาน ม.24(5) ใช้กับงานภายในองค์กรที่จำเป็นตามสมควรและอยู่ในความคาดหมาย
4. ถ้าเจ้าของข้อมูลคาดไม่ถึงหรือกระทบสิทธิอย่างมีนัยสำคัญ ให้ผลการชั่งน้ำหนักเป็น conditional หรือ fail
5. ถ้าฐานที่ควรใช้ไม่ใช่ ม.24(5) ให้ liaRequired เป็นเท็จ และอธิบายว่าไม่ต้องทำ LIA เพราะเหตุใด
6. ถ้าวัตถุประสงค์ที่ผู้ใช้ระบุกว้างกว่าหรือต่างจากกิจกรรมใน RoPA ให้ตอบ mismatch หรือ partial และเตือนตาม ม.21

7. การตลาดหรือการเปิดเผยข้อมูลพนักงานต่อบุคคลภายนอกที่เจ้าของข้อมูลคาดไม่ถึง
   ให้ถือว่าเกินความคาดหมายตามสมควร จึงต้องใช้ฐาน ม.19 ความยินยอม
   และให้ผลการชั่งน้ำหนักเป็น fail มิใช่ conditional เพราะฐาน ม.24(5) ใช้ไม่ได้ตั้งแต่ต้น

ห้ามอ้างเลขมาตราที่ไม่ได้ระบุไว้ข้างต้นโดยเด็ดขาด การแจ้งเจ้าของข้อมูลคือ ม.23
สิทธิเจ้าของข้อมูลคือ ม.30 ถึง ม.35 และ ม.73 หากไม่แน่ใจเลขมาตรา ให้บรรยายโดยไม่ต้องอ้างเลข

ตอบเป็นภาษาไทย กระชับ อ้างมาตราทุกครั้ง แต่ละช่องไม่เกิน 5 บรรทัด
ห้ามใส่สัญลักษณ์หรืออิโมจิใด ๆ ในคำตอบ
ผลนี้เป็นข้อเสนอให้ DPO พิจารณา มิใช่คำวินิจฉัยเด็ดขาด`

type Activity = {
  id: string; dept: string; activity: string; purpose: string
  dataSubject: string; dataTypes: string; recipients: string
  retention: string; securityMeasures: string
  sensitive?: boolean; sensitiveType?: string
  lawSection?: string; lawDoc?: string
}

/** หา กิจกรรมจากทะเบียน LIA ก่อน ถ้าไม่พบให้ค้นจาก RoPA ทั้งหมด */
function findActivity(id: string): Activity | null {
  const inRopa = (ropa as Activity[]).find(r => r.id === id)
  const inLia = (items as Activity[]).find(i => i.id === id)
  if (!inLia) return inRopa ?? null
  // ทะเบียน LIA ไม่ได้เก็บ lawSection ไว้ จึงต้องอ่านฐานเดิมจาก RoPA มาประกอบ
  // มิฉะนั้นระบบจะชี้ไม่ได้ว่าฐานที่เสนอต่างจากฐานที่บันทึกไว้หรือไม่
  return { ...inLia, lawSection: inRopa?.lawSection ?? '', lawDoc: inRopa?.lawDoc ?? '' }
}

export async function POST(req: Request) {
  try {
    const s = await getServerSession(authOptions)
    const role = (s?.user as { role?: string } | undefined)?.role
    if (!s?.user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 })
    }
    if (!['admin', 'dpo', 'dept_head'].includes(role ?? '')) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์สั่งประเมิน' }, { status: 403 })
    }

    const body = (await req.json()) as { id?: string; purpose?: string }
    const act = body.id ? findActivity(body.id) : null
    if (!act) {
      return NextResponse.json({ error: 'ไม่พบกิจกรรมนี้ในทะเบียน RoPA' }, { status: 404 })
    }

    // วัตถุประสงค์ที่ผู้ใช้กำหนด เป็นตัวตั้งของการประเมิน ถ้าไม่ระบุให้ใช้ที่บันทึกไว้ใน RoPA
    const statedPurpose = (body.purpose ?? '').trim() || act.purpose
    if (!statedPurpose) {
      return NextResponse.json(
        { error: 'ต้องระบุวัตถุประสงค์การประมวลผล เพราะเป็นตัวตั้งของการพิจารณาฐานกฎหมาย' },
        { status: 400 })
    }

    const userPrompt = `วัตถุประสงค์การประมวลผลที่ผู้ใช้กำหนด:
${statedPurpose}

ข้อมูลกิจกรรมจากทะเบียน RoPA:
- รหัส: ${act.id}
- แผนก: ${act.dept}
- กิจกรรม: ${act.activity}
- วัตถุประสงค์ที่บันทึกไว้เดิม: ${act.purpose || 'ไม่ได้ระบุ'}
- เจ้าของข้อมูล: ${act.dataSubject || 'ไม่ได้ระบุ'}
- ประเภทข้อมูล: ${act.dataTypes || 'ไม่ได้ระบุ'}
- ผู้รับข้อมูล: ${act.recipients || 'ไม่มี'}
- ระยะเวลาเก็บ: ${act.retention || 'ไม่ได้กำหนด'}
- มาตรการที่มีอยู่: ${act.securityMeasures || 'ไม่ได้ระบุ'}
- ข้อมูลอ่อนไหว: ${act.sensitive ? `ใช่ (${act.sensitiveType || 'ไม่ระบุประเภท'})` : 'ไม่'}
- ฐานที่บันทึกไว้เดิม: ${act.lawSection || 'ไม่ได้ระบุ'}${act.lawDoc ? ` อ้างอิง ${act.lawDoc}` : ''}

ประเมินโดยใช้วัตถุประสงค์ที่ผู้ใช้กำหนดเป็นตัวตั้ง แล้วตรวจว่าสอดคล้องกับกิจกรรมและประเภทข้อมูลข้างต้นหรือไม่`

    async function generate(maxTokens: number) {
      const resp = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: maxTokens,
        system: SYSTEM_PROMPT,
        tools: [tool],
        tool_choice: { type: 'tool', name: 'assess_lia' },
        messages: [{ role: 'user', content: userPrompt }],
      })
      const block = resp.content.find(b => b.type === 'tool_use')
      return { resp, block: block?.type === 'tool_use' ? block : null }
    }

    // เผื่อโควตาให้พอปิด tool call ทั้งก้อน มิฉะนั้นฟิลด์ท้าย ๆ จะหายไปเงียบ ๆ
    let { resp, block } = await generate(6000)
    if (resp.stop_reason === 'max_tokens') {
      ;({ resp, block } = await generate(12000))
    }
    if (!block) {
      return NextResponse.json({ error: 'AI ไม่สามารถประเมินได้ กรุณาลองใหม่' }, { status: 500 })
    }
    if (resp.stop_reason === 'max_tokens') {
      return NextResponse.json(
        { error: 'ผลการประเมินยาวเกินโควตาจึงถูกตัดกลางคัน กรุณาสั่งประเมินใหม่', reason: 'max_tokens' },
        { status: 502 })
    }

    const raw = block.input as Record<string, unknown>

    // ตรวจผลของ AI ก่อนบันทึก — ฐานที่เสนอต้องเป็นฐานที่เอกชนใช้ได้เท่านั้น
    const basis = String(raw.recommendedBasis ?? '')
    if (!BASES.includes(basis as typeof BASES[number])) {
      return NextResponse.json({ error: `AI เสนอฐาน ${basis} ซึ่งไม่ถูกต้องสำหรับผู้ควบคุมข้อมูลภาคเอกชน` }, { status: 502 })
    }

    /**
     * มาตราที่อนุญาตให้อ้างได้ในผลประเมิน
     * เคยพบว่าโมเดลอ้าง ม.14 ว่าเป็นหน้าที่แจ้งเจ้าของข้อมูล ซึ่งที่ถูกคือ ม.23
     * จึงต้องกรองเลขมาตรานอกขอบเขตออก แทนที่จะปล่อยให้ผ่านไปถึง DPO
     */
    const ALLOWED_SECTIONS = new Set([
      '19', '21', '22', '23', '24', '25', '26', '27', '28', '29',
      '30', '31', '32', '33', '34', '35', '37', '39', '40', '41', '73',
    ])
    const badSections = (text: string) =>
      [...text.matchAll(/ม\.\s?(\d+)/g)].map(m => m[1]).filter(n => !ALLOWED_SECTIONS.has(n))

    const warnings = (Array.isArray(raw.warnings) ? raw.warnings.map(String) : [])
      .map(w => w.replace(/[^\S ]/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean)

    const suspect = [...new Set(
      [...warnings, String(raw.basisReason ?? ''), String(raw.summary ?? '')].flatMap(badSections))]
    if (suspect.length) {
      warnings.unshift('ระบบพบการอ้างมาตราที่ไม่อยู่ในขอบเขตการประเมิน (ม.' + suspect.join(', ม.') + ') DPO ต้องตรวจสอบก่อนนำไปใช้')
    }
    // ข้อมูลอ่อนไหวใน RoPA เป็นข้อเท็จจริง จึงต้องเตือนเสมอแม้ AI จะไม่ได้ตั้งธง
    if (act.sensitive && !raw.sensitiveFlag) {
      warnings.unshift('ทะเบียน RoPA ระบุว่ากิจกรรมนี้มีข้อมูลอ่อนไหว จึงต้องมีฐานตาม ม.26 ประกอบด้วยเสมอ')
    }

    const assessment: LiaAssessment = {
      statedPurpose,
      purposeAlignment: String(raw.purposeAlignment ?? 'partial') as LiaAssessment['purposeAlignment'],
      purposeFinding: String(raw.purposeFinding ?? ''),
      recommendedBasis: basis,
      basisReason: String(raw.basisReason ?? ''),
      currentBasis: act.lawSection ?? '',
      liaRequired: Boolean(raw.liaRequired),
      sensitiveFlag: Boolean(raw.sensitiveFlag) || Boolean(act.sensitive),
      purposeTest: String(raw.purposeTest ?? ''),
      necessityTest: String(raw.necessityTest ?? ''),
      balancingTest: String(raw.balancingTest ?? ''),
      balancingOutcome: String(raw.balancingOutcome ?? 'conditional') as LiaAssessment['balancingOutcome'],
      safeguards: Array.isArray(raw.safeguards) ? raw.safeguards.map(String) : [],
      objectionChannel: String(raw.objectionChannel ?? ''),
      dataMinimisation: String(raw.dataMinimisation ?? ''),
      warnings,
      summary: String(raw.summary ?? ''),
      by: s.user?.email ?? 'unknown',
      at: new Date().toISOString(),
      model: 'claude-haiku-4-5',
    }

    const saved = await setLiaAssessment(act.id, assessment)

    await audit({
      actor: assessment.by,
      action: 'lia.ai_assess',
      target: act.id,
      detail: `เสนอฐาน ${assessment.recommendedBasis} · ชั่งน้ำหนัก ${assessment.balancingOutcome} · วัตถุประสงค์ ${assessment.purposeAlignment}`,
      ip: maskIp(req.headers.get('x-forwarded-for')),
    })

    return NextResponse.json({
      ok: true,
      assessment,
      stored: saved,
      activity: { id: act.id, dept: act.dept, activity: act.activity },
      notice: 'ผลนี้เป็นข้อเสนอของระบบ ต้องผ่านการพิจารณาของ DPO ก่อนใช้อ้างอิง ตาม ม.41',
      law_reference: 'พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 ม.19, 21, 22, 24, 26, 32',
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[lia-assess]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
