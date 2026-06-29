import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SYSTEM_PROMPT = `คุณคือผู้เชี่ยวชาญด้าน PDPA ไทย (พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562)
วิเคราะห์ข้อความที่ผ่านการ mask แล้ว (PII ถูกแทนด้วย [TAG]) เพื่อ:
1. ระบุประเภท PII ที่พบ
2. แนะนำแผนก/ฝ่าย เจ้าของข้อมูล และวัตถุประสงค์
3. แนะนำฐานกฎหมาย ม.24 หรือ ม.26

ตอบเป็น JSON เท่านั้น ไม่มีข้อความอื่น`

export async function POST(req: NextRequest) {
  try {
    const { maskedText, detectedPatterns } = await req.json()

    if (!maskedText) return NextResponse.json({ error: 'maskedText required' }, { status: 400 })

    const userMsg = `ข้อความเอกสาร (ข้อมูลจริงถูก mask แล้ว):
${maskedText}

รูปแบบที่ตรวจพบ: ${JSON.stringify(detectedPatterns)}

ตอบเป็น JSON รูปแบบนี้:
{
  "dept": "แผนก/ฝ่ายที่น่าจะเป็นเจ้าของเอกสาร",
  "activity": "ชื่อกิจกรรมการประมวลผล",
  "dataSubject": "ประเภทเจ้าของข้อมูล (เช่น พนักงาน, ลูกค้า, ผู้สมัครงาน)",
  "dataTypes": ["ประเภทข้อมูล 1", "ประเภทข้อมูล 2"],
  "lawfulBasis": "(3) Contract (สัญญา)",
  "lawSection": "ม.24(3)",
  "isSensitive": false,
  "sensitiveReason": "",
  "purpose": "วัตถุประสงค์การประมวลผล",
  "retentionPeriod": "ระยะเวลาเก็บรักษาที่แนะนำ",
  "securityMeasures": "มาตรการความปลอดภัยที่แนะนำ",
  "confidence": 0.92,
  "reasoning": "เหตุผลโดยย่อ"
}`

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMsg }],
    })

    const raw = message.content[0].type === 'text' ? message.content[0].text : ''
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return NextResponse.json({ error: 'AI response parse failed' }, { status: 500 })

    const result = JSON.parse(jsonMatch[0])
    return NextResponse.json({ success: true, result })
  } catch (e) {
    console.error('classify-pii error:', e)
    return NextResponse.json({ error: 'internal error' }, { status: 500 })
  }
}
