import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { validateRightsRequest, calcRightsDeadline } from '@/lib/validate'

export const maxDuration = 60

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

// ── Fee schedule (ข้อ 11 + บัญชีอัตราค่าธรรมเนียม) ─────────────────────────
export const FEE_SCHEDULE = {
  copy_a4: 1,          // ถ่ายเอกสาร A4/แผ่น
  copy_f14: 1.5,       // ถ่ายเอกสาร F14/แผ่น
  copy_b4: 2,          // ถ่ายเอกสาร B4/แผ่น
  blueprint_a2: 8,     // พิมพ์เขียว A2/แผ่น
  blueprint_a1: 15,    // พิมพ์เขียว A1/แผ่น
  blueprint_a0: 30,    // พิมพ์เขียว A0/แผ่น
  print_a4_bw: 3,      // ปริ้นคอมพิวเตอร์ A4 ขาว-ดำ/แผ่น
  certification: 5,    // ค่ารับรองถูกต้อง/คำรับรอง
}

// ── REJECTION GROUNDS (ข้อ 8) ────────────────────────────────────────────────
export const REJECTION_GROUNDS = [
  {
    code: 'ข้อ8(1)',
    label: 'ปฏิบัติตามกฎหมาย/คำสั่งศาล',
    desc: 'การดำเนินการจะขัดต่อกฎหมาย คำสั่งศาล หรือคำสั่งผู้มีอำนาจ',
  },
  {
    code: 'ข้อ8(2)',
    label: 'กระทบสิทธิ์ผู้อื่น/ข้อมูลลับ',
    desc: 'อาจกระทบสิทธิ์เสรีภาพผู้อื่น หรือเปิดเผยข้อมูลลับราชการ ความลับทางการค้า ลิขสิทธิ์ ทรัพย์สินทางปัญญา — ให้ดำเนินการเท่าที่ทำได้โดยตัดทอนส่วนที่กระทบก่อนส่ง',
  },
]

const tools: Anthropic.Tool[] = [
  {
    name: 'verify_identity',
    description: 'ตรวจสอบตัวตนตาม ข้อ 7 — เจ้าของข้อมูลหรือผู้รับมอบอำนาจ + เอกสารราชการ ห้ามสร้างภาระเกินสมควร',
    input_schema: {
      type: 'object' as const,
      properties: {
        verified: { type: 'boolean' },
        identity_method: { type: 'string' },
        is_representative: { type: 'boolean', description: 'เป็นผู้รับมอบอำนาจหรือไม่' },
        representative_doc: { type: 'string', description: 'เอกสารมอบอำนาจ (ถ้ามี)' },
        risk_level: { type: 'string', enum: ['low', 'medium', 'high'] },
        notes: { type: 'string' },
      },
      required: ['verified', 'identity_method', 'is_representative', 'risk_level'],
    },
  },
  {
    name: 'locate_data_in_ropa',
    description: 'ค้นหาข้อมูลส่วนบุคคล — ทั้ง (1) เก็บโดยตรง (2) เก็บจากแหล่งอื่น (3) แหล่งที่มา ตามข้อ 4',
    input_schema: {
      type: 'object' as const,
      properties: {
        found_in_departments: { type: 'array', items: { type: 'string' } },
        data_categories_found: { type: 'array', items: { type: 'string' } },
        direct_data: { type: 'array', items: { type: 'string' }, description: 'ข้อ 4(1) ข้อมูลที่เก็บโดยตรง' },
        indirect_data: { type: 'array', items: { type: 'string' }, description: 'ข้อ 4(2) ข้อมูลจากแหล่งอื่น' },
        data_sources: { type: 'array', items: { type: 'string' }, description: 'ข้อ 4(3) แหล่งที่มา' },
        estimated_records: { type: 'number' },
        estimated_pages: { type: 'number', description: 'จำนวนหน้าโดยประมาณ (สำหรับคำนวณค่าธรรมเนียม)' },
      },
      required: ['found_in_departments', 'data_categories_found', 'estimated_records', 'estimated_pages'],
    },
  },
  {
    name: 'assess_feasibility',
    description: 'ประเมินตาม ข้อ 8 — มีเหตุปฏิเสธ/ตัดทอนหรือไม่, กำหนดเวลาดำเนินการ (ข้อ 9 = 30+30 วัน)',
    input_schema: {
      type: 'object' as const,
      properties: {
        feasible: { type: 'boolean' },
        partial: { type: 'boolean' },
        rejection_ground: {
          type: 'string',
          enum: ['none', 'ข้อ8(1)', 'ข้อ8(2)'],
          description: 'เหตุปฏิเสธตาม ข้อ 8',
        },
        rejection_detail: { type: 'string', description: 'รายละเอียดเหตุปฏิเสธ' },
        can_partial_fulfill: { type: 'boolean', description: 'ดำเนินการบางส่วนได้ (ตัดทอนก่อนส่ง)' },
        needs_extension: { type: 'boolean', description: 'ต้องขยายเวลาไม่เกิน 30 วัน (ข้อ 9)' },
        extension_reason: { type: 'string' },
        action_required: { type: 'string' },
        estimated_completion_days: { type: 'number' },
        fee_applicable: { type: 'boolean', description: 'มีค่าธรรมเนียม (ข้อ 11)' },
        fee_reason: { type: 'string', description: 'เหตุที่เรียกเก็บค่าธรรมเนียม' },
      },
      required: ['feasible', 'partial', 'rejection_ground', 'action_required', 'estimated_completion_days', 'fee_applicable'],
    },
  },
  {
    name: 'draft_response_letter',
    description: 'ร่างหนังสือตอบตาม ม.30 + ประกาศ 16 ก.ค. 2569 — ระบุ 3 ประเภทข้อมูล (ข้อ 4), เหตุปฏิเสธ (ข้อ 8), กำหนดเวลา (ข้อ 9)',
    input_schema: {
      type: 'object' as const,
      properties: {
        subject: { type: 'string' },
        salutation: { type: 'string' },
        body: { type: 'string' },
        action_summary: { type: 'string' },
        completion_date: { type: 'string' },
        extension_notice: { type: 'string', description: 'ข้อความแจ้งขยายเวลา (ถ้ามี)' },
        fee_notice: { type: 'string', description: 'ข้อความแจ้งค่าธรรมเนียม (ถ้ามี)' },
        audit_record_retention: { type: 'string', description: 'แจ้งการเก็บบันทึก 2 ปี (ข้อ 12)' },
        law_references: { type: 'array', items: { type: 'string' } },
        dpo_name: { type: 'string' },
      },
      required: ['subject', 'body', 'action_summary', 'completion_date', 'law_references', 'dpo_name'],
    },
  },
]

const SYSTEM_PROMPT = `คุณเป็น Rights Agent สำหรับ R&B Food Supply Public Company Limited (RBF)
ดำเนินการตาม พ.ร.บ. PDPA 2562 ม.30–36 และประกาศ PDPC 16 ก.ค. 2569

ข้อกำหนดใหม่จากประกาศ 16 ก.ค. 2569:
- ข้อ 4: ผู้ควบคุมต้องระบุข้อมูล 3 ประเภท: (1)โดยตรง (2)จากแหล่งอื่น (3)แหล่งที่มา
- ข้อ 5: รับคำขอได้ 3 ช่องทาง: ด้วยตนเอง, ไปรษณีย์, อิเล็กทรอนิกส์
- ข้อ 7: ยืนยันตัวตนด้วยเอกสารราชการ — ห้ามสร้างภาระเกินสมควร
- ข้อ 8: ปฏิเสธได้ 2 เหตุ: (1)กฎหมาย/ศาล (2)กระทบผู้อื่น/ข้อมูลลับ — ต้องดำเนินการบางส่วนหากทำได้
- ข้อ 9: ตอบภายใน 30 วัน, ขยายได้อีก 30 วัน โดยแจ้งเหตุผล
- ข้อ 11: ปกติไม่เรียกเก็บค่าธรรมเนียม — เรียกได้เฉพาะกรณีสมควร
- ข้อ 12: บันทึกคำขอและการดำเนินการ ≥ 2 ปี

ดำเนินการตามลำดับ: verify_identity → locate_data_in_ropa → assess_feasibility → draft_response_letter
DPO: โฆษิต แก้วเต่า | dpo@rbsupply.co.th`

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      requestType, requesterName, requesterContact,
      idType, requestDetail, requestDate,
      channel = 'electronic',
      isRepresentative = false,
      representativeDoc = '',
      estimatedPages = 0,
    } = body

    if (!requestType || !requesterName) {
      return NextResponse.json({ error: 'requestType และ requesterName จำเป็น' }, { status: 400 })
    }

    const inputValidation = validateRightsRequest({ requestType, requesterName, requesterContact, idType, requestDetail, requestDate })
    const inputErrors = inputValidation.issues.filter(i => i.severity === 'error')
    if (inputErrors.length > 0) {
      return NextResponse.json({ error: inputErrors.map(e => e.message).join(', '), validation: inputValidation }, { status: 400 })
    }

    const deadline = calcRightsDeadline(requestDate ?? new Date().toISOString())

    const rightMap: Record<string, string> = {
      access: 'สิทธิเข้าถึงและรับสำเนา (ม.31)',
      source: 'สิทธิขอทราบแหล่งที่มา (ข้อ 4(3) ประกาศ 16 ก.ค. 2569)',
      correct: 'สิทธิแก้ไข (ม.36)',
      delete: 'สิทธิลบ/ทำลาย (ม.34)',
      object: 'สิทธิคัดค้าน (ม.33)',
      restrict: 'สิทธิระงับ (ม.35)',
      port: 'สิทธิโอนย้าย (ม.32)',
    }
    const channelMap: Record<string, string> = { electronic: 'อิเล็กทรอนิกส์', inperson: 'ด้วยตนเอง', mail: 'ไปรษณีย์' }

    const messages: Anthropic.MessageParam[] = [{
      role: 'user',
      content: `คำร้องสิทธิ: ${rightMap[requestType] ?? requestType}
ชื่อผู้ร้อง: ${requesterName}
ช่องทางติดต่อ: ${requesterContact ?? '-'}
เอกสารยืนยันตัวตน: ${idType ?? 'บัตรประชาชน'}
ช่องทางยื่นคำขอ: ${channelMap[channel] ?? channel}
ผู้รับมอบอำนาจ: ${isRepresentative ? `ใช่ — เอกสาร: ${representativeDoc}` : 'ไม่ใช่'}
รายละเอียด: ${requestDetail ?? '(ไม่ระบุ)'}
จำนวนหน้าโดยประมาณ: ${estimatedPages} หน้า
วันที่รับคำร้อง: ${requestDate ?? new Date().toLocaleDateString('th-TH')}
ดำเนินการตามลำดับ: verify_identity → locate_data_in_ropa → assess_feasibility → draft_response_letter`,
    }]

    const toolCallLog: string[] = []
    let verifyResult: Record<string, unknown> | null = null
    let locateResult: Record<string, unknown> | null = null
    let assessResult: Record<string, unknown> | null = null
    let responseLetterResult: Record<string, unknown> | null = null

    for (let i = 0; i < 10; i++) {
      const resp = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 2500,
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
        if (block.name === 'verify_identity') verifyResult = input
        else if (block.name === 'locate_data_in_ropa') locateResult = input
        else if (block.name === 'assess_feasibility') assessResult = input
        else if (block.name === 'draft_response_letter') responseLetterResult = input
        results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify({ success: true }) })
      }
      messages.push({ role: 'user', content: results })
      if (responseLetterResult) break
    }

    if (!responseLetterResult) {
      return NextResponse.json({ error: 'AI ไม่สามารถร่างหนังสือตอบได้ กรุณาลองใหม่' }, { status: 500 })
    }

    // คำนวณค่าธรรมเนียม (ข้อ 11)
    const feeApplicable = (assessResult?.fee_applicable as boolean) ?? false
    const estimatedFee = feeApplicable && estimatedPages > 0
      ? estimatedPages * FEE_SCHEDULE.print_a4_bw
      : 0

    return NextResponse.json({
      success: true,
      requestType,
      requesterName,
      channel,
      isRepresentative,
      verify: verifyResult,
      locate: locateResult,
      assess: assessResult,
      responseLetter: responseLetterResult,
      toolCallLog,
      validation: inputValidation,
      deadline: deadline.deadline,
      daysLeft: deadline.daysLeft,
      feeSchedule: FEE_SCHEDULE,
      estimatedFee,
      auditRetentionYears: 2,        // ข้อ 12
      requires_dpo_approval: true,
      deadline_days: 30,
      extension_available: true,     // ข้อ 9
      max_extension_days: 30,
      generated_by: 'claude-haiku-4-5',
      law_reference: 'พ.ร.บ. PDPA 2562 ม.30–36, ประกาศ PDPC 16 ก.ค. 2569',
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
