import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

// ── Tool: ตรวจสอบความยินยอมและร่าง consent form ตามประกาศใหม่ (16 ก.ค. 2569) ──
const tools: Anthropic.Tool[] = [
  {
    name: 'validate_consent_requirements',
    description: 'ตรวจสอบว่าความยินยอมครบถ้วนตาม ม.19 และประกาศ 16 ก.ค. 2569',
    input_schema: {
      type: 'object' as const,
      properties: {
        is_specific: { type: 'boolean', description: 'วัตถุประสงค์ชัดเจนเฉพาะเจาะจง' },
        is_informed: { type: 'boolean', description: 'แจ้งข้อมูลครบถ้วนก่อนขอ' },
        is_freely_given: { type: 'boolean', description: 'ให้โดยอิสระ ไม่ถูกบังคับ' },
        is_unambiguous: { type: 'boolean', description: 'ชัดแจ้ง ไม่กำกวม' },
        requires_explicit: { type: 'boolean', description: 'ต้องขอความยินยอมโดยชัดแจ้ง (ข้อมูลอ่อนไหว ม.26)' },
        lawful_basis: { type: 'string', description: 'ฐานกฎหมายที่ใช้ (ม.19/ม.24(1)/ม.26)' },
        issues: { type: 'array', items: { type: 'string' }, description: 'ปัญหาที่พบ' },
        score: { type: 'number', description: 'คะแนน 0-100' },
      },
      required: ['is_specific', 'is_informed', 'is_freely_given', 'is_unambiguous', 'requires_explicit', 'lawful_basis', 'score'],
    },
  },
  {
    name: 'draft_consent_form',
    description: 'ร่างแบบฟอร์มขอความยินยอมตามประกาศ PDPC และ ม.19',
    input_schema: {
      type: 'object' as const,
      properties: {
        title: { type: 'string', description: 'หัวข้อแบบฟอร์ม' },
        data_controller_info: { type: 'string', description: 'ข้อมูลผู้ควบคุมข้อมูล' },
        purpose_statement: { type: 'string', description: 'วัตถุประสงค์การประมวลผล' },
        data_types_collected: { type: 'array', items: { type: 'string' }, description: 'ประเภทข้อมูลที่เก็บ' },
        recipients: { type: 'string', description: 'ผู้รับข้อมูล' },
        retention_period: { type: 'string', description: 'ระยะเวลาเก็บ' },
        rights_summary: { type: 'string', description: 'สรุปสิทธิเจ้าของข้อมูล' },
        withdrawal_method: { type: 'string', description: 'วิธีถอนความยินยอม' },
        consent_checkbox_text: { type: 'string', description: 'ข้อความในช่องยืนยัน' },
        law_references: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'purpose_statement', 'data_types_collected', 'retention_period', 'rights_summary', 'withdrawal_method', 'consent_checkbox_text', 'law_references'],
    },
  },
]

const SYSTEM_PROMPT = `คุณเป็น Consent Agent สำหรับ R&B Food Supply Public Company Limited (RBF)
หน้าที่: ตรวจสอบและร่างความยินยอมตาม พ.ร.บ. PDPA 2562 ม.19 และประกาศ PDPC ฉบับใหม่ (16 ก.ค. 2569)

ข้อกำหนดใหม่จากประกาศ 16 ก.ค. 2569:
- ต้องบันทึกหลักฐานความยินยอมพร้อมวิธีการและวันเวลา
- ต้องแจ้งสิทธิ์การถอนความยินยอมอย่างชัดเจน
- ข้อมูลผู้ควบคุมข้อมูลต้องระบุช่องทาง DPO
- ความยินยอมต้องแยกต่างหากจากเงื่อนไขอื่น
- ต้องระบุระยะเวลาเก็บรักษาข้อมูล

องค์กร:
- ผู้ควบคุมข้อมูล: บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
- DPO: โฆษิต แก้วเต่า | dpo@rbsupply.co.th | 02-xxx-xxxx

กฎ: ใช้เครื่องมือตามลำดับ → validate_consent_requirements → draft_consent_form`

export async function POST(req: NextRequest) {
  try {
    const { purpose, dataTypes, dataSubjectType, isSensitive, retentionPeriod, recipients } = await req.json()
    if (!purpose) return NextResponse.json({ error: 'purpose จำเป็น' }, { status: 400 })

    const messages: Anthropic.MessageParam[] = [{
      role: 'user',
      content: `ร่างและตรวจสอบความยินยอมสำหรับ:
วัตถุประสงค์: ${purpose}
ประเภทข้อมูล: ${dataTypes ?? 'ไม่ระบุ'}
ประเภทเจ้าของข้อมูล: ${dataSubjectType ?? 'ทั่วไป'}
ข้อมูลอ่อนไหว: ${isSensitive ? 'ใช่' : 'ไม่ใช่'}
ระยะเวลาเก็บ: ${retentionPeriod ?? 'ไม่ระบุ'}
ผู้รับข้อมูล: ${recipients ?? 'ภายในองค์กร'}`,
    }]

    let validateResult: Record<string, unknown> | null = null
    let draftResult: Record<string, unknown> | null = null
    const toolCallLog: string[] = []

    for (let i = 0; i < 6; i++) {
      const resp = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 2000,
        system: SYSTEM_PROMPT,
        tools,
        messages,
      })

      if (resp.stop_reason === 'end_turn') break

      const toolBlocks = resp.content.filter(b => b.type === 'tool_use')
      if (!toolBlocks.length) break

      messages.push({ role: 'assistant', content: resp.content })

      const results: Anthropic.ToolResultBlockParam[] = []
      for (const block of toolBlocks) {
        if (block.type !== 'tool_use') continue
        toolCallLog.push(block.name)
        const input = block.input as Record<string, unknown>
        if (block.name === 'validate_consent_requirements') validateResult = input
        if (block.name === 'draft_consent_form') draftResult = input
        results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify({ success: true }) })
      }
      messages.push({ role: 'user', content: results })
      if (draftResult) break
    }

    if (!draftResult) {
      return NextResponse.json({ error: 'ไม่สามารถร่างความยินยอมได้ กรุณาลองใหม่' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      validation: validateResult,
      consentForm: draftResult,
      toolCallLog,
      requires_dpo_approval: true,
      generated_by: 'claude-haiku-4-5',
      law_reference: 'พ.ร.บ. PDPA 2562 ม.19, ประกาศ PDPC 16 ก.ค. 2569',
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
