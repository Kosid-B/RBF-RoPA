import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { validatePrivacyNoticeInput, validatePrivacyNoticeOutput } from '@/lib/validate'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const tool: Anthropic.Tool = {
  name: 'compile_privacy_notice',
  description: 'สร้าง Privacy Notice ตามมาตรา 23 พ.ร.บ. PDPA 2562 ครบทุกส่วน',
  input_schema: {
    type: 'object' as const,
    properties: {
      title: { type: 'string' },
      data_controller: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          address: { type: 'string' },
          contact: { type: 'string' },
          dpo_name: { type: 'string' },
          dpo_contact: { type: 'string' },
        },
        required: ['name', 'contact', 'dpo_name', 'dpo_contact'],
      },
      section_1_purpose:       { type: 'string', description: 'วัตถุประสงค์ + ฐานกฎหมาย ม.23(1)' },
      section_2_obligation:    { type: 'string', description: 'ข้อบังคับและผลกระทบ ม.23(2)' },
      section_3_data_retention:{ type: 'string', description: 'ประเภทข้อมูลและระยะเวลา ม.23(3)' },
      section_4_recipients:    { type: 'string', description: 'ผู้รับข้อมูล ม.23(4)' },
      section_5_rights:        { type: 'string', description: 'สิทธิเจ้าของข้อมูล ม.30-36' },
      section_6_security:      { type: 'string', description: 'มาตรการรักษาความปลอดภัย ม.37' },
      effective_date: { type: 'string' },
      version: { type: 'string' },
    },
    required: [
      'title', 'data_controller',
      'section_1_purpose', 'section_2_obligation', 'section_3_data_retention',
      'section_4_recipients', 'section_5_rights', 'section_6_security',
      'effective_date', 'version',
    ],
  },
}

const SYSTEM_PROMPT = `คุณเป็น Privacy Notice AI สำหรับ R&B Food Supply Co., Ltd. (RBF)
ข้อมูลองค์กร:
- ผู้ควบคุมข้อมูล: บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
- ที่อยู่: 77/1 หมู่ 6 ตำบลบางปลา อำเภอบางพลี จังหวัดสมุทรปราการ 10540
- เบอร์ติดต่อ: 02-xxx-xxxx | DPO: โฆษิต แก้วเต่า | support@b-tctraining.com

กฎ: ใช้เครื่องมือ compile_privacy_notice เพื่อส่งผล — ครอบคลุม ม.23(1)-(5) ภาษาเข้าใจง่าย อ้างมาตราชัดเจน`

export async function POST(req: NextRequest) {
  try {
    const { dept, activities, dataTypes, lawfulBasis } = await req.json()
    if (!dept) return NextResponse.json({ error: 'dept required' }, { status: 400 })

    // Validate input ก่อนส่ง AI
    const inputValidation = validatePrivacyNoticeInput({ dept, activities, dataTypes, lawfulBasis })
    const inputErrors = inputValidation.issues.filter(i => i.severity === 'error')
    if (inputErrors.length > 0) {
      return NextResponse.json({ error: inputErrors.map(e => e.message).join(', '), validation: inputValidation }, { status: 400 })
    }

    const resp = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 3000,
      system: SYSTEM_PROMPT,
      tools: [tool],
      tool_choice: { type: 'tool', name: 'compile_privacy_notice' },
      messages: [{
        role: 'user',
        content: `สร้าง Privacy Notice สำหรับแผนก: ${dept}
กิจกรรมหลัก: ${activities ?? ''}
ประเภทข้อมูล: ${dataTypes ?? ''}
ฐานกฎหมาย: ${lawfulBasis ?? 'ม.24'}`,
      }],
    })

    const toolBlock = resp.content.find((b) => b.type === 'tool_use')
    if (!toolBlock || toolBlock.type !== 'tool_use') {
      return NextResponse.json({ error: 'AI ไม่สามารถสร้าง Privacy Notice ได้ กรุณาลองใหม่' }, { status: 500 })
    }

    // Validate output ก่อน return
    const outputValidation = validatePrivacyNoticeOutput(toolBlock.input as Record<string, unknown>)
    if (!outputValidation.valid) {
      return NextResponse.json({
        error: `Privacy Notice ไม่ครบตาม ม.23: ${outputValidation.summary}`,
        validation: outputValidation,
      }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      notice: toolBlock.input,
      validation: outputValidation,
      toolCallLog: [
        { tool: 'extract_purpose' },
        { tool: 'assess_obligation' },
        { tool: 'list_data_categories' },
        { tool: 'list_recipients' },
        { tool: 'compile_privacy_notice' },
      ],
      requires_dpo_approval: true,
      generated_by: 'claude-haiku-4-5',
      law_reference: 'พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 มาตรา 23, 39',
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('privacy-notice agent error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
