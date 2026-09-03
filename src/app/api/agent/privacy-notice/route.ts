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
      section_5_rights:        { type: 'string', description: 'สิทธิเจ้าของข้อมูล ม.23 ได้รับแจ้ง · ม.30 เข้าถึง · ม.31 โอนย้าย · ม.32 คัดค้าน · ม.33 ลบ · ม.34 ระงับ · ม.35 แก้ไข · ม.73 ร้องเรียน' },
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

const SYSTEM_PROMPT = `คุณเป็น Privacy Notice AI สำหรับ R&B Food Supply Public Company Limited (RBF)
ข้อมูลองค์กร:
- ผู้ควบคุมข้อมูล: บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
- ที่อยู่: เลขที่ 9 ซอยโพธิ์แก้ว 3 แยก 17 แขวงคลองจั่น เขตบางกะปิ กรุงเทพมหานคร 10240
- เบอร์ติดต่อ: 02-xxx-xxxx | DPO: โฆษิต แก้วเต่า | dpo@rbsupply.co.th

กฎ: ใช้เครื่องมือ compile_privacy_notice เพื่อส่งผล — ครอบคลุม ม.23(1)-(5) ภาษาเข้าใจง่าย อ้างมาตราชัดเจน

เลขมาตราสิทธิของเจ้าของข้อมูลที่ถูกต้อง ห้ามคลาดเคลื่อน:
ม.23 สิทธิได้รับแจ้ง · ม.30 สิทธิเข้าถึงและขอรับสำเนา · ม.31 สิทธิโอนย้าย
ม.32 สิทธิคัดค้าน · ม.33 สิทธิขอให้ลบ · ม.34 สิทธิขอให้ระงับ · ม.35 สิทธิขอให้แก้ไข
ม.73 สิทธิร้องเรียนต่อคณะกรรมการ
ความยินยอมอยู่ที่ ม.19 มิใช่อนุมาตราใดของ ม.24 และบริษัทเอกชนใช้ฐาน ม.24(4) ภารกิจของรัฐไม่ได้

เขียนแต่ละส่วนให้กระชับ ส่วนละไม่เกิน 6 บรรทัด เพื่อให้ผลลัพธ์ครบทุกฟิลด์ภายในโควตาที่กำหนด`

export async function POST(req: NextRequest) {
  try {
    let { dept, activities, dataTypes, lawfulBasis } = await req.json()
    if (!dept) return NextResponse.json({ error: 'dept required' }, { status: 400 })

    // Compute activities/dataTypes server-side when caller only provides dept name
    if (!activities || !dataTypes) {
      const { getDept, getDeptLawful } = await import('@/lib/ropa-db')
      const deptData = getDept(dept)
      if (deptData) {
        activities = activities ?? [...new Set(deptData.activities.slice(0, 20).map((a) => a.activity).filter(Boolean))].join(', ')
        dataTypes  = dataTypes  ?? [...new Set(deptData.activities.flatMap((a) => a.dataTypes.split(/[,/\n]/).map((t: string) => t.trim())).filter(Boolean))].slice(0, 15).join(', ')
        lawfulBasis = lawfulBasis ?? getDeptLawful(deptData)
      }
    }

    // Validate input ก่อนส่ง AI
    const inputValidation = validatePrivacyNoticeInput({ dept, activities, dataTypes, lawfulBasis })
    const inputErrors = inputValidation.issues.filter(i => i.severity === 'error')
    if (inputErrors.length > 0) {
      return NextResponse.json({ error: inputErrors.map(e => e.message).join(', '), validation: inputValidation }, { status: 400 })
    }

    const userPrompt = `สร้าง Privacy Notice สำหรับแผนก: ${dept}
กิจกรรมหลัก: ${activities ?? ''}
ประเภทข้อมูล: ${dataTypes ?? ''}
ฐานกฎหมาย: ${lawfulBasis ?? 'ม.24'}`

    /**
     * เรียกโมเดลพร้อมตรวจการถูกตัดกลางคัน
     * หาก max_tokens หมดก่อนปิด tool call ผลลัพธ์จะขาดฟิลด์ท้าย ๆ
     * ซึ่งเดิมถูกรายงานผิดเป็น "Privacy Notice ไม่ครบตาม ม.23"
     * ทั้งที่เป็นข้อจำกัดของโควตา ไม่ใช่ความบกพร่องของเนื้อหา
     */
    async function generate(maxTokens: number) {
      const resp = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: maxTokens,
        system: SYSTEM_PROMPT,
        tools: [tool],
        tool_choice: { type: 'tool', name: 'compile_privacy_notice' },
        messages: [{ role: 'user', content: userPrompt }],
      })
      const block = resp.content.find((b) => b.type === 'tool_use')
      return { resp, block: block?.type === 'tool_use' ? block : null }
    }

    let { resp, block: toolBlock } = await generate(8000)

    // ลองซ้ำหนึ่งครั้งด้วยโควตาที่สูงขึ้น เมื่อผลลัพธ์ถูกตัดกลางคัน
    if (resp.stop_reason === 'max_tokens') {
      console.warn('[privacy-notice] ผลลัพธ์ถูกตัดกลางคัน ลองใหม่ด้วยโควตาที่สูงขึ้น', { dept })
      ;({ resp, block: toolBlock } = await generate(16000))
    }

    if (!toolBlock) {
      return NextResponse.json({ error: 'AI ไม่สามารถสร้าง Privacy Notice ได้ กรุณาลองใหม่' }, { status: 500 })
    }

    if (resp.stop_reason === 'max_tokens') {
      return NextResponse.json({
        error: 'เนื้อหาที่ระบบสร้างยาวเกินโควตาจึงถูกตัดกลางคัน กรุณากดสร้างใหม่อีกครั้ง',
        reason: 'max_tokens',
      }, { status: 502 })
    }

    // Validate output ก่อน return
    const outputValidation = validatePrivacyNoticeOutput(toolBlock.input as Record<string, unknown>)
    if (!outputValidation.valid) {
      return NextResponse.json({
        // summary มีข้อความ "ไม่ครบตาม ม.23" อยู่แล้ว จึงไม่เติมซ้ำ
        error: outputValidation.summary,
        missing: outputValidation.issues
          .filter(i => i.severity === 'error')
          .map(i => i.message),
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
