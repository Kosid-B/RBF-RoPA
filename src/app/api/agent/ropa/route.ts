/**
 * RoPA AI Agent — ใช้ Claude tool_use (agentic loop)
 * รับ maskedText → วิเคราะห์ PII → สร้าง RoPA entry
 * ข้อมูลจริงไม่เคยออกนอก API นี้
 */
import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

// ---- Tool Definitions ----
const TOOLS: Anthropic.Tool[] = [
  {
    name: 'identify_pii_types',
    description: 'วิเคราะห์ข้อความที่ mask แล้ว เพื่อระบุประเภทข้อมูลส่วนบุคคลที่พบ',
    input_schema: {
      type: 'object' as const,
      properties: {
        pii_types: {
          type: 'array',
          items: { type: 'string' },
          description: 'รายการประเภท PII เช่น ["ชื่อ-นามสกุล", "เลขบัตรประชาชน", "ข้อมูลสุขภาพ"]',
        },
        has_sensitive_data: {
          type: 'boolean',
          description: 'true ถ้าพบข้อมูลอ่อนไหว ม.26',
        },
        sensitive_categories: {
          type: 'array',
          items: { type: 'string' },
          description: 'ประเภท ม.26 ที่พบ เช่น ["ข้อมูลสุขภาพ", "ศาสนา"]',
        },
      },
      required: ['pii_types', 'has_sensitive_data'],
    },
  },
  {
    name: 'identify_data_owner',
    description: 'ระบุแผนก/ฝ่ายที่เป็นเจ้าของข้อมูล และประเภทเจ้าของข้อมูล (Data Subject)',
    input_schema: {
      type: 'object' as const,
      properties: {
        dept: {
          type: 'string',
          description: 'แผนก/ฝ่าย เช่น HR, IT, บัญชี, ขาย Retail',
        },
        data_subject_type: {
          type: 'string',
          description: 'ประเภทเจ้าของข้อมูล: พนักงาน | ผู้สมัครงาน | ลูกค้า | คู่ค้า | บุคคลภายนอก | ผู้บริหาร',
        },
        activity_name: {
          type: 'string',
          description: 'ชื่อกิจกรรมการประมวลผล เช่น "การรับสมัครและคัดเลือกพนักงาน"',
        },
        purpose: {
          type: 'string',
          description: 'วัตถุประสงค์การประมวลผลข้อมูล',
        },
      },
      required: ['dept', 'data_subject_type', 'activity_name', 'purpose'],
    },
  },
  {
    name: 'recommend_lawful_basis',
    description: 'แนะนำฐานกฎหมาย ม.24 หรือ ม.26 ที่เหมาะสมที่สุด',
    input_schema: {
      type: 'object' as const,
      properties: {
        lawful_basis: {
          type: 'string',
          enum: [
            '(1) Consent (ความยินยอม)',
            '(2) Vital Interest (ปกป้องชีวิต)',
            '(3) Contract (สัญญา)',
            '(4) Legal Obligation (หน้าที่ตามกฎหมาย)',
            '(5) Legitimate Interest (ประโยชน์อันชอบ)',
            '(6) Legal Obligation (ปฏิบัติตามกฎหมายเฉพาะ)',
          ],
          description: 'ฐานกฎหมาย ม.24 ที่แนะนำ',
        },
        law_section: {
          type: 'string',
          description: 'มาตราที่อ้างอิง เช่น ม.24(3), ม.26(1)',
        },
        law_reference: {
          type: 'string',
          description: 'กฎหมายที่อ้างอิงเฉพาะ เช่น พ.ร.บ.แรงงาน 2541',
        },
        lia_required: {
          type: 'boolean',
          description: 'true ถ้าต้องทำ LIA (Legitimate Interest Assessment)',
        },
        reasoning: {
          type: 'string',
          description: 'เหตุผลการเลือกฐานกฎหมายนี้',
        },
        confidence: {
          type: 'number',
          description: 'ความมั่นใจ 0.0-1.0',
        },
      },
      required: ['lawful_basis', 'law_section', 'lia_required', 'reasoning', 'confidence'],
    },
  },
  {
    name: 'create_ropa_entry',
    description: 'สร้าง RoPA entry ที่สมบูรณ์ พร้อมส่งให้ DPO อนุมัติ',
    input_schema: {
      type: 'object' as const,
      properties: {
        dept: { type: 'string' },
        activity: { type: 'string' },
        data_subject: { type: 'string' },
        data_types: { type: 'array', items: { type: 'string' } },
        lawful_basis: { type: 'string' },
        law_section: { type: 'string' },
        law_reference: { type: 'string' },
        is_sensitive: { type: 'boolean' },
        sensitive_categories: { type: 'array', items: { type: 'string' } },
        purpose: { type: 'string' },
        retention_period: { type: 'string' },
        security_measures: { type: 'string' },
        lia_required: { type: 'boolean' },
        overall_confidence: { type: 'number' },
        requires_dpo_review: { type: 'boolean' },
        dpo_notes: { type: 'string' },
      },
      required: ['dept', 'activity', 'data_subject', 'data_types', 'lawful_basis', 'overall_confidence'],
    },
  },
]

const SYSTEM = `คุณคือ RoPA AI Agent สำหรับ R&B Food Supply ผู้เชี่ยวชาญด้าน PDPA ไทย

บริบท:
- บริษัทผลิตอาหาร (ขนมปัง, เบเกอรี่) มี 27 แผนก, 268 กิจกรรม RoPA
- DPO: โฆษิต แก้วเต่า ต้องอนุมัติทุก entry ก่อนบันทึก
- ข้อมูลที่ได้รับเป็น masked text ([ชื่อ-นามสกุล], [เลขบัตร] ฯลฯ)

กระบวนการ (ต้องทำตามลำดับ):
1. identify_pii_types — ระบุประเภท PII ที่พบ
2. identify_data_owner — ระบุแผนก, เจ้าของข้อมูล, ชื่อกิจกรรม
3. recommend_lawful_basis — แนะนำฐานกฎหมาย ม.24 หรือ ม.26
4. create_ropa_entry — สร้าง entry พร้อม requires_dpo_review: true เสมอ

กฎสำคัญ:
- ถ้าพบ ม.26 → sensitive: true, แนะนำ Explicit Consent, dpo_notes อธิบาย
- ถ้า confidence < 0.75 → requires_dpo_review: true เสมอ
- ถ้าเป็น CCTV → ม.24(5) + lia_required: true
- ถ้าเป็นสิ่งแวดล้อม/ความปลอดภัย → ม.24(6) + ระบุ พ.ร.บ. เฉพาะ`

// ---- Agentic Loop ----
async function runAgent(maskedText: string, detectedPatterns: string[]) {
  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: `วิเคราะห์เอกสารนี้เพื่อสร้าง RoPA entry:

ข้อความ (masked):
${maskedText}

Pattern ที่ client ตรวจพบ: ${detectedPatterns.join(', ')}

กรุณาใช้ tools ตามลำดับเพื่อสร้าง RoPA entry ที่สมบูรณ์`,
    },
  ]

  let ropaEntry = null
  const toolCallLog: { tool: string; result: unknown }[] = []

  // Agentic loop — max 6 iterations
  for (let i = 0; i < 6; i++) {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      system: SYSTEM,
      tools: TOOLS,
      messages,
    })

    // Add assistant response to history
    messages.push({ role: 'assistant', content: response.content })

    if (response.stop_reason === 'end_turn') break

    if (response.stop_reason === 'tool_use') {
      const toolResults: Anthropic.ToolResultBlockParam[] = []

      for (const block of response.content) {
        if (block.type !== 'tool_use') continue

        let result: unknown
        const input = block.input as Record<string, unknown>

        // Process each tool call — these are pure data transformations (no side effects)
        switch (block.name) {
          case 'identify_pii_types':
            result = { acknowledged: true, pii_count: (input.pii_types as string[]).length }
            break
          case 'identify_data_owner':
            result = { acknowledged: true, dept: input.dept }
            break
          case 'recommend_lawful_basis':
            result = { acknowledged: true, basis: input.lawful_basis }
            break
          case 'create_ropa_entry':
            ropaEntry = input
            result = { success: true, message: 'RoPA entry สร้างแล้ว รอ DPO อนุมัติ' }
            break
          default:
            result = { error: 'unknown tool' }
        }

        toolCallLog.push({ tool: block.name, result })
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result) })
      }

      messages.push({ role: 'user', content: toolResults })
    }

    if (ropaEntry) break
  }

  return { ropaEntry, toolCallLog, messageCount: messages.length }
}

// ---- API Handler ----
export async function POST(req: NextRequest) {
  try {
    const { maskedText, detectedPatterns = [] } = await req.json()
    if (!maskedText) return NextResponse.json({ error: 'maskedText required' }, { status: 400 })

    const { ropaEntry, toolCallLog } = await runAgent(maskedText, detectedPatterns)

    if (!ropaEntry) return NextResponse.json({ error: 'Agent ไม่สามารถสร้าง RoPA entry ได้' }, { status: 500 })

    return NextResponse.json({
      success: true,
      ropaEntry,
      toolCallLog,
      requiresDpoApproval: true,
      agentVersion: 'claude-sonnet-4-6',
      timestamp: new Date().toISOString(),
    })
  } catch (e) {
    console.error('RoPA agent error:', e)
    return NextResponse.json({ error: 'Agent error' }, { status: 500 })
  }
}
