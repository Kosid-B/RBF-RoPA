import Anthropic from '@anthropic-ai/sdk'
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import { listArticles, saveArticle, newArticleId, type Article } from '@/lib/article-store'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SYSTEM_PROMPT = `คุณคือเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคลที่เขียนบทความให้ความรู้แก่พนักงาน
บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน) ซึ่งเป็นผู้ผลิตและจำหน่ายวัตถุดิบอาหาร

== ผู้อ่าน ==
พนักงานทั่วไปที่ไม่มีพื้นฐานกฎหมาย ทั้งฝ่ายผลิต คลังสินค้า ขาย บัญชี และสำนักงาน

== ข้อกำหนดของบทความ ==
1. ยาว 350–500 คำ อ่านจบใน 2–3 นาที
2. เปิดด้วยสถานการณ์จริงที่พนักงานเจอในงานประจำวัน ไม่เปิดด้วยนิยามกฎหมาย
3. อธิบายด้วยภาษาที่คนทั่วไปเข้าใจ หากใช้ศัพท์กฎหมายต้องอธิบายทันที
4. อ้างเลขมาตราให้ถูกต้องเสมอ ดังนี้
   ม.19 ความยินยอม · ม.22 เก็บเท่าที่จำเป็น · ม.23 การแจ้งเจ้าของข้อมูล
   ม.24 ฐานกฎหมายข้อมูลทั่วไป · ม.26 ข้อมูลอ่อนไหว · ม.27 ใช้ตามวัตถุประสงค์
   ม.28 โอนข้อมูลไปต่างประเทศ · ม.30 สิทธิเข้าถึง · ม.31 สิทธิโอนย้าย
   ม.32 สิทธิคัดค้าน · ม.33 สิทธิลบ · ม.34 สิทธิระงับ · ม.35 สิทธิแก้ไข
   ม.37 มาตรการความปลอดภัยและการแจ้งเหตุละเมิด · ม.39 RoPA · ม.41 DPO
   ม.73 สิทธิร้องเรียน
   ห้ามอ้างว่าความยินยอมอยู่ใน ม.24(1) และห้ามแนะนำให้เอกชนใช้ ม.24(4)
5. ปิดท้ายด้วยสิ่งที่พนักงานทำได้จริง 3 ข้อ
6. ห้ามยกตัวอย่างที่มีข้อมูลส่วนบุคคลจริงของบุคคลใด ให้ใช้ชื่อสมมติเท่านั้น
7. เนื้อหาเป็น Markdown อย่างง่าย ใช้ ## สำหรับหัวข้อย่อย และ - สำหรับรายการ
   ห้ามใช้ตาราง รูปภาพ หรือลิงก์ภายนอก
8. เขียนเป็นภาษาไทยทั้งหมด`

const TOPIC_POOL = [
  'การส่งไฟล์ที่มีข้อมูลพนักงานทางแชตและอีเมล',
  'กล้องวงจรปิดในที่ทำงานกับสิทธิของพนักงาน',
  'ข้อมูลสุขภาพจากการตรวจสุขภาพประจำปี',
  'การเก็บสำเนาบัตรประชาชนของผู้มาติดต่อ',
  'สิทธิคัดค้านตามมาตรา 32 ใช้เมื่อไรได้บ้าง',
  'ทำอย่างไรเมื่อข้อมูลลูกค้ารั่วไหล',
  'การใช้ไลน์กลุ่มงานกับข้อมูลส่วนบุคคล',
  'เก็บเอกสารเก่านานแค่ไหนจึงจะพอดี',
  'ข้อมูลผู้สมัครงานที่ไม่ได้รับคัดเลือก',
  'การใช้บริการคลาวด์ต่างประเทศกับมาตรา 28',
  'ความต่างระหว่างข้อมูลทั่วไปกับข้อมูลอ่อนไหว',
  'สแกนลายนิ้วมือเข้างานทำได้หรือไม่',
]

const OUTPUT_TOOL: Anthropic.Tool = {
  name: 'submit_article',
  description: 'ส่งบทความให้ความรู้ PDPA สำหรับให้ DPO ตรวจก่อนเผยแพร่',
  input_schema: {
    type: 'object' as const,
    properties: {
      title: { type: 'string', description: 'ชื่อบทความ กระชับ ไม่เกิน 60 ตัวอักษร ชวนอ่าน' },
      summary: { type: 'string', description: 'สรุปสาระสำคัญ 1-2 ประโยค สำหรับแสดงบนหน้าแรก' },
      body: { type: 'string', description: 'เนื้อหาบทความแบบ Markdown อย่างง่าย 350-500 คำ' },
      law: { type: 'string', description: 'มาตราหลักที่บทความนี้พูดถึง เช่น ม.32 หรือ ม.24(5)' },
      tags: { type: 'array', items: { type: 'string' }, description: 'คำสำคัญ 2-4 คำ' },
    },
    required: ['title', 'summary', 'body', 'law', 'tags'],
  },
}

/** เลือกหัวข้อที่ยังไม่เคยใช้ ถ้าใช้ครบแล้วให้วนกลับมาที่หัวข้อที่เก่าที่สุด */
function pickTopic(used: string[]): string {
  const fresh = TOPIC_POOL.filter(t => !used.some(u => u.includes(t.slice(0, 14))))
  if (fresh.length) return fresh[0]
  return TOPIC_POOL[used.length % TOPIC_POOL.length]
}

async function generate(actor: string): Promise<Article> {
  const existing = await listArticles()
  const topic = pickTopic(existing.map(a => a.title + ' ' + a.tags.join(' ')))

  const res = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4000,
    system: SYSTEM_PROMPT,
    tools: [OUTPUT_TOOL],
    tool_choice: { type: 'tool', name: 'submit_article' },
    messages: [{
      role: 'user',
      content: `เขียนบทความให้ความรู้ประจำสัปดาห์ หัวข้อ: ${topic}\n\n` +
        (existing.length
          ? `บทความที่เคยเผยแพร่แล้ว ห้ามเขียนซ้ำ:\n${existing.slice(0, 12).map(a => `- ${a.title}`).join('\n')}`
          : 'ยังไม่มีบทความก่อนหน้า นี่เป็นฉบับแรก'),
    }],
  })

  const call = res.content.find(b => b.type === 'tool_use')
  if (!call || call.type !== 'tool_use') throw new Error('สร้างบทความไม่สำเร็จ')
  const input = call.input as { title: string; summary: string; body: string; law: string; tags: string[] }

  const article: Article = {
    id: newArticleId(),
    title: input.title,
    summary: input.summary,
    body: input.body,
    law: input.law,
    tags: input.tags ?? [],
    status: 'draft',
    createdAt: new Date().toISOString(),
    createdBy: 'ai',
    reviewedAt: null,
    reviewedBy: null,
    reviewNote: '',
    publishedAt: null,
  }
  await saveArticle(article)

  await audit({
    actor, action: 'article.generate',
    target: article.id, detail: article.title,
  })

  return article
}

/**
 * เรียกโดย Vercel Cron ทุกวันจันทร์ 02:00 UTC ซึ่งตรงกับ 09:00 น. ตามเวลาประเทศไทย
 * Vercel จะแนบ Authorization: Bearer <CRON_SECRET> มาให้อัตโนมัติเมื่อมีการตั้งค่าตัวแปรนี้
 */
export async function GET(req: Request) {
  const auth = req.headers.get('authorization')
  const expected = process.env.CRON_SECRET
  if (!expected || auth !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 401 })
  }

  try {
    // กันสร้างซ้ำ — หาก cron ถูกเรียกซ้ำหรือมีการสร้างไปแล้วในสัปดาห์เดียวกัน
    // ให้ข้ามไป เพื่อไม่ให้คิวรออนุมัติของ DPO บวมโดยไม่จำเป็น
    const recentCutoff = Date.now() - 6 * 24 * 60 * 60 * 1000
    const existing = await listArticles()
    const madeThisWeek = existing.find(a =>
      new Date(a.createdAt).getTime() > recentCutoff && a.createdBy.startsWith('ai'))

    if (madeThisWeek) {
      return NextResponse.json({
        ok: true, skipped: true,
        reason: 'มีบทความที่สร้างภายใน 6 วันที่ผ่านมาแล้ว',
        id: madeThisWeek.id, title: madeThisWeek.title,
      })
    }

    const a = await generate('cron')
    return NextResponse.json({ ok: true, skipped: false, id: a.id, title: a.title })
  } catch (e) {
    console.error('[article generate cron]', e)
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 })
  }
}

/** สร้างเพิ่มด้วยตนเองโดย DPO */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role
  if (role !== 'admin' && role !== 'dpo') {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'ยังไม่ได้ตั้งค่า ANTHROPIC_API_KEY' }, { status: 503 })
  }
  try {
    const a = await generate(session?.user?.email ?? 'unknown')
    await audit({
      actor: session?.user?.email ?? 'unknown',
      action: 'article.generate', target: a.id, detail: 'สร้างด้วยตนเอง',
      ip: maskIp(req.headers.get('x-forwarded-for')),
    })
    return NextResponse.json({ ok: true, article: a })
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 })
  }
}
