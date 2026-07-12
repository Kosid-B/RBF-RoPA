import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { validateRightsRequest, calcRightsDeadline } from '@/lib/validate'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const tools: Anthropic.Tool[] = [
  {
    name: 'verify_identity',
    description: 'ตรวจสอบตัวตนเจ้าของข้อมูล — ชื่อ, เลขบัตร (masked), ความสัมพันธ์กับข้อมูลใน RoPA',
    input_schema: {
      type: 'object' as const,
      properties: {
        verified: { type: 'boolean', description: 'ยืนยันตัวตนสำเร็จหรือไม่' },
        identity_method: { type: 'string', description: 'วิธีการยืนยันตัวตน (บัตรประชาชน/พาสปอร์ต/อื่นๆ)' },
        risk_level: { type: 'string', enum: ['low', 'medium', 'high'], description: 'ระดับความเสี่ยงของคำร้อง' },
        notes: { type: 'string' },
      },
      required: ['verified', 'identity_method', 'risk_level'],
    },
  },
  {
    name: 'locate_data_in_ropa',
    description: 'ค้นหาข้อมูลส่วนบุคคลของเจ้าของข้อมูลในบันทึก RoPA ทุกแผนก',
    input_schema: {
      type: 'object' as const,
      properties: {
        found_in_departments: {
          type: 'array',
          items: { type: 'string' },
          description: 'รายชื่อแผนกที่พบข้อมูลของเจ้าของข้อมูล',
        },
        data_categories_found: {
          type: 'array',
          items: { type: 'string' },
          description: 'ประเภทข้อมูลที่พบ',
        },
        estimated_records: { type: 'number', description: 'จำนวนรายการข้อมูลโดยประมาณ' },
        search_notes: { type: 'string' },
      },
      required: ['found_in_departments', 'data_categories_found', 'estimated_records'],
    },
  },
  {
    name: 'assess_feasibility',
    description: 'ประเมินว่าคำร้องสามารถดำเนินการได้หรือไม่ — ตามกฎหมาย PDPA และสัญญา',
    input_schema: {
      type: 'object' as const,
      properties: {
        feasible: { type: 'boolean', description: 'ดำเนินการได้หรือไม่' },
        partial: { type: 'boolean', description: 'ดำเนินการได้บางส่วนหรือไม่' },
        legal_basis_to_refuse: { type: 'string', description: 'ฐานกฎหมายที่ใช้ปฏิเสธ (ถ้ามี)' },
        action_required: { type: 'string', description: 'สิ่งที่ต้องดำเนินการ' },
        estimated_completion_days: { type: 'number', description: 'จำนวนวันที่คาดว่าจะเสร็จ (ไม่เกิน 30)' },
      },
      required: ['feasible', 'partial', 'action_required', 'estimated_completion_days'],
    },
  },
  {
    name: 'draft_response_letter',
    description: 'ร่างหนังสือตอบกลับเจ้าของข้อมูล — ระบุผลการดำเนินการ, มาตราที่อ้างอิง, กำหนดเสร็จ',
    input_schema: {
      type: 'object' as const,
      properties: {
        subject: { type: 'string', description: 'หัวข้อหนังสือ' },
        salutation: { type: 'string', description: 'คำขึ้นต้น' },
        body: { type: 'string', description: 'เนื้อหาหลักของหนังสือ' },
        action_summary: { type: 'string', description: 'สรุปการดำเนินการ' },
        completion_date: { type: 'string', description: 'วันที่คาดว่าจะแล้วเสร็จ (ISO date)' },
        law_references: {
          type: 'array',
          items: { type: 'string' },
          description: 'มาตราที่อ้างอิง',
        },
        dpo_name: { type: 'string' },
      },
      required: ['subject', 'body', 'action_summary', 'completion_date', 'law_references', 'dpo_name'],
    },
  },
]

const SYSTEM_PROMPT = `คุณเป็น Rights Agent สำหรับ R&B Food Supply Co., Ltd. (RBF)
หน้าที่: ประมวลผลคำร้องสิทธิเจ้าของข้อมูลตาม พ.ร.บ. PDPA 2562 มาตรา 30–36

ข้อมูลองค์กร:
- ผู้ควบคุมข้อมูล: บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
- ที่อยู่: 77/1 หมู่ 6 ตำบลบางปลา อำเภอบางพลี จังหวัดสมุทรปราการ 10540
- DPO: โฆษิต แก้วเต่า | dpo@rbfood.co.th

กฎ:
1. ใช้เครื่องมือตามลำดับ: verify_identity → locate_data_in_ropa → assess_feasibility → draft_response_letter
2. ต้องร่างหนังสือตอบทุกครั้ง — แม้จะปฏิเสธคำร้อง ต้องระบุเหตุผลตามกฎหมาย
3. กำหนดตอบ: ภายใน 30 วันนับจากวันรับคำร้อง (ม.30)
4. ถ้าคำร้องซับซ้อน สามารถขยายได้อีก 30 วัน (ม.30 วรรค 4) แต่ต้องแจ้งผู้ร้อง`

export async function POST(req: NextRequest) {
  try {
    const { requestType, requesterName, requesterContact, idType, requestDetail, requestDate } = await req.json()
    if (!requestType || !requesterName) {
      return NextResponse.json({ error: 'requestType และ requesterName จำเป็น' }, { status: 400 })
    }

    // Validate input
    const inputValidation = validateRightsRequest({ requestType, requesterName, requesterContact, idType, requestDetail, requestDate })
    const inputErrors = inputValidation.issues.filter(i => i.severity === 'error')
    if (inputErrors.length > 0) {
      return NextResponse.json({ error: inputErrors.map(e => e.message).join(', '), validation: inputValidation }, { status: 400 })
    }

    // คำนวณ deadline ที่ถูกต้อง
    const deadline = calcRightsDeadline(requestDate ?? new Date().toISOString())

    const rightMap: Record<string, string> = {
      access: 'สิทธิเข้าถึง (ม.31)',
      correct: 'สิทธิแก้ไข (ม.36)',
      delete: 'สิทธิลบ/ทำลาย (ม.34)',
      object: 'สิทธิคัดค้าน (ม.33)',
      restrict: 'สิทธิระงับ (ม.35)',
      port: 'สิทธิโอนย้าย (ม.32)',
    }

    const messages: Anthropic.MessageParam[] = [
      {
        role: 'user',
        content: `คำร้องสิทธิ: ${rightMap[requestType] ?? requestType}
ชื่อผู้ร้อง: ${requesterName}
ช่องทางติดต่อ: ${requesterContact ?? '-'}
เอกสารยืนยันตัวตน: ${idType ?? 'บัตรประชาชน'}
รายละเอียดคำร้อง: ${requestDetail ?? '(ไม่ระบุ)'}
วันที่รับคำร้อง: ${requestDate ?? new Date().toLocaleDateString('th-TH')}

กรุณาดำเนินการตามขั้นตอน: ยืนยันตัวตน → ค้นหาข้อมูล → ประเมินความเป็นไปได้ → ร่างหนังสือตอบ`,
      },
    ]

    const toolCallLog: string[] = []
    let verifyResult: Record<string, unknown> | null = null
    let locateResult: Record<string, unknown> | null = null
    let assessResult: Record<string, unknown> | null = null
    let responseLetterResult: Record<string, unknown> | null = null

    for (let i = 0; i < 8; i++) {
      const resp = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 2000,
        system: SYSTEM_PROMPT,
        tools,
        messages,
      })

      if (resp.stop_reason === 'end_turn') break

      const toolUseBlocks = resp.content.filter((b) => b.type === 'tool_use')
      if (toolUseBlocks.length === 0) break

      messages.push({ role: 'assistant', content: resp.content })

      const toolResults: Anthropic.ToolResultBlockParam[] = []
      for (const block of toolUseBlocks) {
        if (block.type !== 'tool_use') continue
        toolCallLog.push(block.name)

        const input = block.input as Record<string, unknown>
        if (block.name === 'verify_identity') verifyResult = input
        else if (block.name === 'locate_data_in_ropa') locateResult = input
        else if (block.name === 'assess_feasibility') assessResult = input
        else if (block.name === 'draft_response_letter') responseLetterResult = input

        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: JSON.stringify({ success: true, result: input }),
        })
      }

      messages.push({ role: 'user', content: toolResults })

      if (responseLetterResult) break
    }

    if (!responseLetterResult) {
      return NextResponse.json({ error: 'AI ไม่สามารถร่างหนังสือตอบได้ กรุณาลองใหม่' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      requestType,
      requesterName,
      verify: verifyResult,
      locate: locateResult,
      assess: assessResult,
      responseLetter: responseLetterResult,
      toolCallLog,
      validation: inputValidation,
      deadline: deadline.deadline,
      daysLeft: deadline.daysLeft,
      requires_dpo_approval: true,
      deadline_days: 30,
      generated_by: 'claude-haiku-4-5',
      law_reference: 'พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 มาตรา 30–36',
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('rights agent error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
