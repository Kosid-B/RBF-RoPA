import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SYSTEM_PROMPT = `คุณคือ AI Agent ผู้เชี่ยวชาญกฎหมาย PDPA ของไทย ทำหน้าที่วิเคราะห์ฐานกฎหมายการประมวลผลข้อมูลส่วนบุคคลตามมาตรา 24 แห่ง พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562

== มาตรา 24 (ฐานกฎหมาย 6 ข้อ) ==
ห้ามเก็บรวบรวมข้อมูลส่วนบุคคลโดยไม่ได้รับความยินยอม เว้นแต่:
(1) ม.24(1) — ประวัติศาสตร์/จดหมายเหตุ/วิจัย/สถิติเพื่อประโยชน์สาธารณะ (มีมาตรการปกป้องเหมาะสม)
(2) ม.24(2) — ป้องกัน/ระงับอันตรายต่อชีวิต ร่างกาย หรือสุขภาพของบุคคล
(3) ม.24(3) — จำเป็นเพื่อปฏิบัติตามสัญญา หรือดำเนินการตามคำขอก่อนทำสัญญา
(4) ม.24(4) — จำเป็นเพื่อภารกิจประโยชน์สาธารณะ หรือใช้อำนาจรัฐที่ได้รับมอบหมาย
(5) ม.24(5) — จำเป็นเพื่อประโยชน์โดยชอบด้วยกฎหมาย (Legitimate Interest) เว้นแต่สิทธิเจ้าของข้อมูลสำคัญกว่า → ต้องทำ LIA
(6) ม.24(6) — ปฏิบัติตามกฎหมายของผู้ควบคุมข้อมูล (Legal Obligation)
[Consent] — ได้รับความยินยอมชัดแจ้งจากเจ้าของข้อมูล (ใช้เมื่อไม่เข้าข้อยกเว้น 1-6)

== บริบทองค์กร ==
ผู้ควบคุมข้อมูล: บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (R&B Food Supply)
ประเภทธุรกิจ: ผลิตและจำหน่ายวัตถุดิบอาหาร (B2B/B2C)
DPO: โฆษิต แก้วเต่า

== หลักการวิเคราะห์ ==
1. ใช้เครื่องมือตามลำดับ: analyze_activity → check_necessity → assess_basis_options → recommend_lawful_basis
2. เลือกฐานที่เหมาะสมที่สุด 1 ข้อหลัก (อาจมีสำรอง)
3. ถ้า ม.24(5) → ระบุว่าต้องทำ LIA (Legitimate Interest Assessment)
4. ถ้าไม่เข้าข้อยกเว้นใดเลย → แนะนำ Consent
5. ระบุความเสี่ยงและข้อควรระวัง
6. ตอบเป็นภาษาไทย`

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'analyze_activity',
    description: 'วิเคราะห์กิจกรรมการประมวลผลข้อมูลเพื่อทำความเข้าใจวัตถุประสงค์และบริบท',
    input_schema: {
      type: 'object' as const,
      properties: {
        activity_type: { type: 'string', description: 'ประเภทกิจกรรม เช่น HR, Sales, Marketing, Legal, Operations' },
        primary_purpose: { type: 'string', description: 'วัตถุประสงค์หลักของการประมวลผล' },
        data_subjects: { type: 'string', description: 'ประเภทเจ้าของข้อมูล เช่น พนักงาน ลูกค้า คู่ค้า' },
        contractual_relationship: { type: 'boolean', description: 'มีความสัมพันธ์ตามสัญญากับเจ้าของข้อมูลหรือไม่' },
        legal_requirement: { type: 'boolean', description: 'มีกฎหมายกำหนดให้ต้องเก็บข้อมูลนี้หรือไม่' },
      },
      required: ['activity_type', 'primary_purpose', 'data_subjects', 'contractual_relationship', 'legal_requirement'],
    },
  },
  {
    name: 'check_necessity',
    description: 'ตรวจสอบความจำเป็นของการประมวลผล — ข้อมูลนี้จำเป็นต้องเก็บจริงหรือไม่ และเก็บเท่าที่จำเป็นหรือเปล่า',
    input_schema: {
      type: 'object' as const,
      properties: {
        is_necessary: { type: 'boolean', description: 'จำเป็นต้องประมวลผลข้อมูลนี้เพื่อบรรลุวัตถุประสงค์หรือไม่' },
        proportionate: { type: 'boolean', description: 'ข้อมูลที่เก็บสมส่วนกับวัตถุประสงค์หรือไม่' },
        alternative_exists: { type: 'boolean', description: 'มีวิธีอื่นที่ไม่ต้องใช้ข้อมูลส่วนบุคคลเพื่อบรรลุวัตถุประสงค์เดียวกันหรือไม่' },
        necessity_reason: { type: 'string', description: 'เหตุผลที่การประมวลผลนี้จำเป็น' },
      },
      required: ['is_necessary', 'proportionate', 'alternative_exists', 'necessity_reason'],
    },
  },
  {
    name: 'assess_basis_options',
    description: 'ประเมินความเหมาะสมของแต่ละฐานกฎหมาย ม.24 สำหรับกิจกรรมนี้',
    input_schema: {
      type: 'object' as const,
      properties: {
        m24_1_applicable: { type: 'boolean', description: 'ม.24(1) — วิจัย/สถิติ/ประวัติศาสตร์ ใช้ได้หรือไม่' },
        m24_2_applicable: { type: 'boolean', description: 'ม.24(2) — ป้องกันอันตรายต่อชีวิต/สุขภาพ ใช้ได้หรือไม่' },
        m24_3_applicable: { type: 'boolean', description: 'ม.24(3) — ปฏิบัติตามสัญญา ใช้ได้หรือไม่' },
        m24_4_applicable: { type: 'boolean', description: 'ม.24(4) — ภารกิจสาธารณะ/อำนาจรัฐ ใช้ได้หรือไม่' },
        m24_5_applicable: { type: 'boolean', description: 'ม.24(5) — Legitimate Interest ใช้ได้หรือไม่' },
        m24_5_lia_required: { type: 'boolean', description: 'ถ้าใช้ ม.24(5) ต้องทำ LIA หรือไม่' },
        m24_6_applicable: { type: 'boolean', description: 'ม.24(6) — Legal Obligation ใช้ได้หรือไม่' },
        m24_6_law_reference: { type: 'string', description: 'กฎหมายที่กำหนดให้ต้องเก็บ (ถ้า ม.24(6))' },
        consent_needed: { type: 'boolean', description: 'ต้องใช้ Consent (ไม่เข้าข้อยกเว้นใดเลย)' },
      },
      required: ['m24_1_applicable', 'm24_2_applicable', 'm24_3_applicable', 'm24_4_applicable', 'm24_5_applicable', 'm24_6_applicable', 'consent_needed'],
    },
  },
  {
    name: 'recommend_lawful_basis',
    description: 'สรุปและแนะนำฐานกฎหมายที่เหมาะสมที่สุด พร้อมเหตุผลและข้อควรระวัง',
    input_schema: {
      type: 'object' as const,
      properties: {
        primary_basis: {
          type: 'string',
          enum: ['ม.24(1)', 'ม.24(2)', 'ม.24(3)', 'ม.24(4)', 'ม.24(5)', 'ม.24(6)', 'Consent'],
          description: 'ฐานกฎหมายหลักที่แนะนำ',
        },
        primary_basis_description: { type: 'string', description: 'คำอธิบายฐานกฎหมายหลักในบริบทของกิจกรรมนี้' },
        secondary_basis: { type: 'string', description: 'ฐานกฎหมายสำรอง (ถ้ามี)' },
        requires_lia: { type: 'boolean', description: 'ต้องจัดทำ LIA (Legitimate Interest Assessment) หรือไม่' },
        requires_consent_form: { type: 'boolean', description: 'ต้องมีแบบฟอร์มขอความยินยอมหรือไม่' },
        risk_level: {
          type: 'string',
          enum: ['low', 'medium', 'high'],
          description: 'ระดับความเสี่ยงด้านกฎหมาย',
        },
        risk_reason: { type: 'string', description: 'เหตุผลของระดับความเสี่ยง' },
        recommendations: {
          type: 'array',
          items: { type: 'string' },
          description: 'ข้อแนะนำเพิ่มเติมสำหรับ DPO',
        },
        lawful_basis_text: { type: 'string', description: 'ข้อความอธิบายฐานกฎหมายสำหรับกรอกใน RoPA (ภาษาไทย)' },
      },
      required: ['primary_basis', 'primary_basis_description', 'requires_lia', 'requires_consent_form', 'risk_level', 'risk_reason', 'recommendations', 'lawful_basis_text'],
    },
  },
]

interface AnalysisResult {
  primary_basis: string
  primary_basis_description: string
  secondary_basis?: string
  requires_lia: boolean
  requires_consent_form: boolean
  risk_level: 'low' | 'medium' | 'high'
  risk_reason: string
  recommendations: string[]
  lawful_basis_text: string
  toolCallLog: { tool: string; summary: string }[]
}

async function runLawfulBasisAgent(
  activity: string,
  purpose: string,
  dataSubject: string,
  dataTypes: string,
  dept: string
): Promise<AnalysisResult> {
  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: `วิเคราะห์ฐานกฎหมาย ม.24 สำหรับกิจกรรมนี้:

แผนก: ${dept}
ชื่อกิจกรรม: ${activity}
วัตถุประสงค์: ${purpose}
เจ้าของข้อมูล: ${dataSubject}
ประเภทข้อมูล: ${dataTypes}

กรุณาวิเคราะห์และแนะนำฐานกฎหมายที่เหมาะสมที่สุดตาม ม.24 พ.ร.บ. PDPA 2562`,
    },
  ]

  const toolCallLog: { tool: string; summary: string }[] = []
  let result: AnalysisResult | null = null

  for (let i = 0; i < 10; i++) {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      tools: TOOLS,
      messages,
    })

    if (response.stop_reason === 'end_turn') break

    if (response.stop_reason === 'tool_use') {
      const assistantContent = response.content
      messages.push({ role: 'assistant', content: assistantContent })

      const toolResults: Anthropic.ToolResultBlockParam[] = []

      for (const block of assistantContent) {
        if (block.type !== 'tool_use') continue
        const input = block.input as Record<string, unknown>

        toolCallLog.push({ tool: block.name, summary: JSON.stringify(input).slice(0, 120) })

        if (block.name === 'recommend_lawful_basis') {
          result = {
            primary_basis: input.primary_basis as string,
            primary_basis_description: input.primary_basis_description as string,
            secondary_basis: input.secondary_basis as string | undefined,
            requires_lia: input.requires_lia as boolean,
            requires_consent_form: input.requires_consent_form as boolean,
            risk_level: input.risk_level as 'low' | 'medium' | 'high',
            risk_reason: input.risk_reason as string,
            recommendations: input.recommendations as string[],
            lawful_basis_text: input.lawful_basis_text as string,
            toolCallLog,
          }
        }

        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: 'บันทึกผลการวิเคราะห์แล้ว' })
      }

      messages.push({ role: 'user', content: toolResults })
      if (result) break
    }
  }

  if (!result) throw new Error('AI Agent ไม่สามารถวิเคราะห์ฐานกฎหมายได้')
  return result
}

export async function POST(req: NextRequest) {
  try {
    const { activity, purpose, dataSubject, dataTypes, dept } = await req.json()
    if (!activity || !purpose) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุชื่อกิจกรรมและวัตถุประสงค์' }, { status: 400 })
    }
    const result = await runLawfulBasisAgent(activity, purpose, dataSubject ?? '', dataTypes ?? '', dept ?? '')
    return NextResponse.json({ success: true, ...result })
  } catch (err) {
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 })
  }
}
