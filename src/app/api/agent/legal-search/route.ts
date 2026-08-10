/**
 * Legal Search AI Agent
 * รับคำถามเกี่ยวกับกฎหมาย PDPA → สืบค้น → สรุปประเด็น → อ้างฐานกฎหมาย
 */
import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

// ─── Knowledge Base ──────────────────────────────────────────────────────────
const LAW_KNOWLEDGE = `
== พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA) ==
ม.6: นิยาม "ข้อมูลส่วนบุคคล" = ข้อมูลที่ทำให้ระบุตัวบุคคลได้ ไม่ว่าทางตรงหรือทางอ้อม
ม.22: Data Minimization — เก็บเท่าที่จำเป็นตามวัตถุประสงค์ที่ระบุไว้
ม.23: ห้ามประมวลผลโดยไม่มีฐานกฎหมาย
ม.24: ฐานกฎหมาย 6 ข้อ (ไม่รวม Consent)
  (1) วิจัย/สถิติ/จดหมายเหตุ/ประวัติศาสตร์ เพื่อประโยชน์สาธารณะ
  (2) ป้องกัน/ระงับอันตรายต่อชีวิต ร่างกาย สุขภาพ
  (3) จำเป็นตามสัญญา หรือดำเนินการตามคำขอก่อนทำสัญญา
  (4) ภารกิจประโยชน์สาธารณะ / ใช้อำนาจรัฐ
  (5) Legitimate Interest (ต้องทำ LIA — สิทธิผู้ควบคุมต้องไม่เกินสิทธิเจ้าของข้อมูล)
  (6) Legal Obligation — ปฏิบัติตามกฎหมายที่บังคับ
ม.26: ข้อมูลอ่อนไหว 9 ประเภท — ต้องขอ Explicit Consent ยกเว้นมีข้อยกเว้น ม.26(1)-(6)
  ข้อมูลอ่อนไหว: เชื้อชาติ ชาติพันธุ์ ความคิดเห็นทางการเมือง ลัทธิศาสนา พฤติกรรมทางเพศ
  ประวัติอาชญากรรม ข้อมูลสุขภาพ ความพิการ ข้อมูลสหภาพแรงงาน พันธุกรรม ชีวมิติ
ม.30: แจ้งวัตถุประสงค์ก่อนหรือขณะเก็บรวบรวม (Privacy Notice)
ม.32: มาตรการความมั่นคงปลอดภัยที่เหมาะสม (CIA)
ม.37: Data Breach — แจ้ง PDPC ภายใน 72 ชม. ถ้าเสี่ยงสูงแจ้งเจ้าของข้อมูลด้วย
ม.39: RoPA — ผู้ควบคุมต้องจัดทำบันทึกรายการกิจกรรมการประมวลผล
ม.41-47: สิทธิเจ้าของข้อมูล: เข้าถึง / แก้ไข / ลบ / ระงับ / คัดค้าน / โอนย้าย
ม.66-67: โทษทางแพ่ง ปรับสูงสุด 5 ล้านบาท / อาญา จำคุกสูงสุด 1 ปี

== ประกาศ T-0026: การจัดทำ RoPA ==
ข้อ 3: รายการขั้นต่ำใน RoPA = ชื่อผู้ควบคุม / วัตถุประสงค์ / ประเภทเจ้าของข้อมูล / ประเภทข้อมูล / ผู้รับข้อมูล / ระยะเวลา / มาตรการความปลอดภัย
ข้อ 4: ทำเป็นหนังสือหรืออิเล็กทรอนิกส์ — ต้องพร้อมให้ PDPC ตรวจ

== ประกาศ T-0024: ยกเว้น RoPA สำหรับกิจการขนาดเล็ก ==
ยกเว้น: < 10 คน รายได้ต่ำ ไม่เก็บข้อมูลอ่อนไหว ไม่ส่งต่างประเทศ
ไม่ยกเว้น: ถ้ามีความเสี่ยงสูง เก็บ ม.26 หรือส่งต่างประเทศ

== ประกาศ T-0028: มาตรฐานความปลอดภัย ==
ข้อ 3: มาตรการองค์กร (นโยบาย Access Control Audit Trail)
ข้อ 4: มาตรการเทคนิค (Encryption, Log, MFA)
ข้อ 6: Incident Response Plan + Data Breach Notification

== ประกาศ T-0012: หลักเกณฑ์ความยินยอม ==
ต้องชัดแจ้ง เป็นอิสระ เฉพาะเจาะจง มีข้อมูลครบ
ถอนได้ตลอด ต้องบันทึกหลักฐาน

== TDPG 3.0 (ETDA): แนวปฏิบัติ ==
C5.1: Data Inventory — สำรวจข้อมูลทั้งหมด
C5.2: Privacy by Design — ฝัง Privacy ตั้งแต่ออกแบบ
C5.3: Data Flow Map
C5.4: DPIA — ประเมินผลกระทบ
C5.5: Third Party Management — ควบคุม Data Processor

== กฎหมายที่เป็น Legal Obligation (ม.24(6)) ==
พ.ร.บ.คุ้มครองแรงงาน 2541: เก็บข้อมูลพนักงาน ≥ 2 ปีหลังออก
ประมวลกฎหมายแพ่งและพาณิชย์: สัญญาจ้าง เอกสารธุรกรรม
พ.ร.บ.บัญชี 2543: เอกสารบัญชี ≥ 5 ปี
พ.ร.บ.ประกันสังคม 2533: ข้อมูลประกันสังคมพนักงาน
พ.ร.บ.ควบคุมโรค 2558: ข้อมูลสุขภาพในบริบทสาธารณสุข
พ.ร.บ.สิ่งแวดล้อม 2535: ข้อมูลผู้รับผิดชอบด้านสิ่งแวดล้อม (จป.)
พ.ร.บ.คุ้มครองผู้บริโภค 2522: ข้อมูลลูกค้าในการร้องเรียน
พ.ร.บ.แรงงานต่างด้าว 2560: Work Permit แรงงานต่างชาติ
ประมวลรัษฎากร: ข้อมูลภาษี เลขผู้เสียภาษี
พ.ร.บ.มหาชน/เอกชน: ข้อมูลกรรมการบริษัท ผู้ถือหุ้น (DBD)
`

const SYSTEM_PROMPT = `คุณคือ Legal Research AI Agent ผู้เชี่ยวชาญกฎหมาย PDPA ของประเทศไทย
ทำหน้าที่สืบค้นกฎหมายที่เกี่ยวข้อง สรุปประเด็นสำคัญ และอ้างฐานกฎหมายที่ถูกต้อง

ฐานข้อมูลกฎหมายที่คุณมี:
${LAW_KNOWLEDGE}

บริบท:
- ผู้ใช้งาน: DPO (โฆษิต แก้วเต่า) และทีม Compliance ของ R&B Food Supply
- ระบบ: PDPA Manager — มีโมดูล RoPA, Consent, Data Breach, Rights, Privacy Notice

วิธีการทำงาน:
1. ใช้ search_laws ค้นหากฎหมายที่เกี่ยวข้องกับ query
2. ใช้ extract_key_sections ดึงมาตราสำคัญ
3. ถ้า query เกี่ยวกับการอ้างฐานกฎหมาย → ใช้ recommend_legal_basis ด้วย
4. สรุปผ่าน summarize_findings

กฎ:
- อ้างชื่อกฎหมาย มาตรา พ.ศ. ให้ครบเสมอ
- ถ้าไม่แน่ใจ ให้บอก "ควรปรึกษาทนายความ PDPA" แทนการเดา
- ตอบเป็นภาษาไทย กระชับ ชัดเจน
- เน้น practical สำหรับ DPO นำไปใช้จริง`

// ─── Tools ──────────────────────────────────────────────────────────────────
const TOOLS: Anthropic.Tool[] = [
  {
    name: 'search_laws',
    description: 'สืบค้นกฎหมาย ประกาศ และแนวปฏิบัติที่เกี่ยวข้องกับ query',
    input_schema: {
      type: 'object' as const,
      properties: {
        query_topic: { type: 'string', description: 'หัวข้อที่ค้นหา เช่น "ข้อมูลสุขภาพ", "CCTV", "การส่งข้อมูลต่างประเทศ"' },
        relevant_laws: {
          type: 'array',
          items: { type: 'string' },
          description: 'รายชื่อกฎหมายที่เกี่ยวข้อง เช่น ["พ.ร.บ. PDPA 2562", "ประกาศ T-0026", "TDPG 3.0"]',
        },
        coverage_note: { type: 'string', description: 'หมายเหตุเกี่ยวกับความครอบคลุมของการค้นหา' },
      },
      required: ['query_topic', 'relevant_laws'],
    },
  },
  {
    name: 'extract_key_sections',
    description: 'ดึงมาตรา/ข้อที่สำคัญและสรุปสาระสำคัญของแต่ละมาตรา',
    input_schema: {
      type: 'object' as const,
      properties: {
        sections: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              law: { type: 'string', description: 'ชื่อกฎหมาย' },
              section: { type: 'string', description: 'มาตรา/ข้อ เช่น ม.26, ข้อ 3' },
              topic: { type: 'string', description: 'หัวข้อสั้น ๆ' },
              summary: { type: 'string', description: 'สาระสำคัญ 1-2 ประโยค' },
              compliance_action: { type: 'string', description: 'สิ่งที่ DPO/องค์กรต้องทำเพื่อให้สอดคล้อง' },
            },
            required: ['law', 'section', 'topic', 'summary', 'compliance_action'],
          },
          description: 'รายการมาตราที่เกี่ยวข้อง',
        },
      },
      required: ['sections'],
    },
  },
  {
    name: 'recommend_legal_basis',
    description: 'แนะนำฐานกฎหมายที่เหมาะสม พร้อมกฎหมายที่เกี่ยวข้องเพิ่มเติม',
    input_schema: {
      type: 'object' as const,
      properties: {
        primary_basis: {
          type: 'string',
          enum: ['ม.24(1)', 'ม.24(2)', 'ม.24(3)', 'ม.24(4)', 'ม.24(5)', 'ม.24(6)', 'Consent (ม.19)', 'Explicit Consent (ม.26)'],
        },
        basis_description: { type: 'string', description: 'คำอธิบายฐานกฎหมายในบริบทนี้' },
        supporting_laws: {
          type: 'array',
          items: { type: 'string' },
          description: 'กฎหมายอื่นที่สนับสนุนหรือเกี่ยวข้อง เช่น พ.ร.บ.แรงงาน, พ.ร.บ.บัญชี',
        },
        requires_lia: { type: 'boolean', description: 'ต้องทำ Legitimate Interest Assessment หรือไม่' },
        risk_flags: {
          type: 'array',
          items: { type: 'string' },
          description: 'จุดเสี่ยงที่ DPO ต้องระวัง',
        },
      },
      required: ['primary_basis', 'basis_description', 'supporting_laws', 'requires_lia', 'risk_flags'],
    },
  },
  {
    name: 'summarize_findings',
    description: 'สรุปผลการสืบค้นกฎหมายในรูปแบบที่ DPO นำไปใช้ได้ทันที',
    input_schema: {
      type: 'object' as const,
      properties: {
        title: { type: 'string', description: 'หัวข้อสรุป' },
        answer: { type: 'string', description: 'คำตอบหลักสำหรับคำถาม (2-4 ประโยค)' },
        key_laws: {
          type: 'array',
          items: { type: 'string' },
          description: 'กฎหมายหลักที่เกี่ยวข้อง ระบุ ชื่อ+มาตรา',
        },
        practical_steps: {
          type: 'array',
          items: { type: 'string' },
          description: 'ขั้นตอน/action ที่ DPO ควรทำ',
        },
        legal_basis_suggestion: { type: 'string', description: 'ฐานกฎหมายที่แนะนำ (ถ้าถามเรื่องฐาน)' },
        caution: { type: 'string', description: 'ข้อควรระวังหรือข้อจำกัด (ถ้ามี)' },
        confidence: {
          type: 'string',
          enum: ['high', 'medium', 'low'],
          description: 'ความมั่นใจในคำตอบ',
        },
      },
      required: ['title', 'answer', 'key_laws', 'practical_steps', 'confidence'],
    },
  },
]

// ─── Types ───────────────────────────────────────────────────────────────────
interface LegalSection {
  law: string
  section: string
  topic: string
  summary: string
  compliance_action: string
}

interface SearchResult {
  title: string
  answer: string
  key_laws: string[]
  practical_steps: string[]
  legal_basis_suggestion?: string
  caution?: string
  confidence: 'high' | 'medium' | 'low'
  extracted_sections: LegalSection[]
  tool_trace: string[]
}

// ─── Agentic Loop ─────────────────────────────────────────────────────────────
async function runLegalSearchAgent(query: string): Promise<SearchResult> {
  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: `สืบค้นและสรุปประเด็นกฎหมาย PDPA สำหรับคำถามนี้:

"${query}"

กรุณา:
1. ค้นหากฎหมายที่เกี่ยวข้องทั้งหมด
2. ดึงมาตราสำคัญพร้อม compliance action
3. ถ้าเกี่ยวกับฐานกฎหมาย → แนะนำฐานที่เหมาะสมพร้อมกฎหมายสนับสนุน
4. สรุปผลในรูปแบบที่ DPO นำไปใช้ได้ทันที`,
    },
  ]

  let summary: Omit<SearchResult, 'extracted_sections' | 'tool_trace'> | null = null
  let extractedSections: LegalSection[] = []
  const toolTrace: string[] = []

  for (let i = 0; i < 8; i++) {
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

        toolTrace.push(`[${block.name}] ${JSON.stringify(input).slice(0, 100)}`)

        if (block.name === 'extract_key_sections') {
          extractedSections = (input.sections as LegalSection[]) ?? []
        }

        if (block.name === 'summarize_findings') {
          summary = {
            title: input.title as string,
            answer: input.answer as string,
            key_laws: input.key_laws as string[],
            practical_steps: input.practical_steps as string[],
            legal_basis_suggestion: input.legal_basis_suggestion as string | undefined,
            caution: input.caution as string | undefined,
            confidence: input.confidence as 'high' | 'medium' | 'low',
          }
        }

        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: 'บันทึกผลการวิเคราะห์แล้ว',
        })
      }

      messages.push({ role: 'user', content: toolResults })
      if (summary) break
    }
  }

  if (!summary) throw new Error('AI Agent ไม่สามารถสรุปผลได้')

  return { ...summary, extracted_sections: extractedSections, tool_trace: toolTrace }
}

// ─── API Handler ──────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const { query } = await req.json()
    if (!query?.trim()) {
      return NextResponse.json({ success: false, error: 'กรุณาระบุคำถาม' }, { status: 400 })
    }

    const result = await runLegalSearchAgent(query.trim())
    return NextResponse.json({ success: true, ...result })
  } catch (err) {
    console.error('Legal search agent error:', err)
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 })
  }
}
