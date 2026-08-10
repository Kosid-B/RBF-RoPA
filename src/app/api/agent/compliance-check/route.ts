import Anthropic from '@anthropic-ai/sdk'
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import { readFiles, MAX_FILES, type Block } from '@/lib/doc-intake'
import { CHECKLIST, VERDICTS } from '@/lib/compliance-checklist'

export const dynamic = 'force-dynamic'
export const maxDuration = 180

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SYSTEM_PROMPT = `คุณคือผู้ตรวจสอบการปฏิบัติตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 ของประเทศไทย
หน้าที่ของคุณคืออ่านเอกสารที่องค์กรส่งมา แล้วตรวจว่าปฏิบัติตามข้อกำหนดแต่ละข้อหรือไม่

== หลักการตรวจที่ต้องยึดเคร่งครัด ==
1. ตัดสินจากสิ่งที่ปรากฏในเอกสารเท่านั้น ห้ามสันนิษฐานว่าองค์กรทำแล้วเพียงเพราะเป็นเรื่องปกติที่ควรทำ
2. ทุกข้อที่ตัดสินว่าผ่านหรือผ่านบางส่วน ต้องยกข้อความจากเอกสารมาอ้างเป็นหลักฐาน (evidence)
   หากยกข้อความมาไม่ได้ ห้ามตัดสินว่าผ่าน
3. หากเอกสารที่ให้มาไม่ครอบคลุมข้อกำหนดนั้นเลย ให้ตอบ not_found ไม่ใช่ fail
   ความต่างคือ fail หมายถึงพบข้อความแล้วแต่ไม่ถูกต้องหรือไม่ครบ ส่วน not_found คือไม่มีเอกสารมาให้ตรวจ
4. หากข้อกำหนดไม่เกี่ยวข้องกับองค์กรนี้จริง ๆ ให้ตอบ na พร้อมเหตุผล
5. เข้มงวดกับเลขมาตรา หากเอกสารอ้างเลขมาตราผิดต้องระบุเป็นข้อบกพร่อง
   สิทธิที่ถูกต้องคือ ม.23 ได้รับแจ้ง ม.30 เข้าถึง ม.31 โอนย้าย ม.32 คัดค้าน ม.33 ลบ ม.34 ระงับ ม.35 แก้ไข ม.73 ร้องเรียน
   ความยินยอมอยู่ที่ ม.19 ไม่ใช่ ม.24(1)
   ม.24(4) เป็นฐานภารกิจรัฐ บริษัทเอกชนใช้ไม่ได้
6. ให้ข้อเสนอแนะที่ปฏิบัติได้จริงและเจาะจง ไม่ใช่คำแนะนำกว้าง ๆ

ตอบเป็นภาษาไทยทั้งหมด`

const OUTPUT_TOOL: Anthropic.Tool = {
  name: 'submit_compliance_check',
  description: 'ส่งผลการตรวจการปฏิบัติตามกฎหมายรายข้อกำหนด',
  input_schema: {
    type: 'object' as const,
    properties: {
      documentSummary: { type: 'string', description: 'สรุปว่าเอกสารที่ได้รับคืออะไรบ้าง 2-3 ประโยค' },
      scopeNote: { type: 'string', description: 'ข้อจำกัดของการตรวจ เช่น เอกสารที่ขาดไปทำให้ตรวจข้อใดไม่ได้' },
      results: {
        type: 'array',
        description: 'ผลการตรวจ ต้องมีครบทุกข้อกำหนดที่ระบุในคำสั่ง',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'รหัสข้อกำหนดตามที่ให้ไว้' },
            verdict: { type: 'string', enum: [...VERDICTS], description: 'ผลการตัดสิน' },
            reason: { type: 'string', description: 'เหตุผลของการตัดสิน อ้างอิงข้อเท็จจริงในเอกสาร' },
            evidence: {
              type: 'array', items: { type: 'string' },
              description: 'ข้อความที่ยกมาจากเอกสารเป็นหลักฐาน พร้อมระบุชื่อไฟล์ ต้องมีเมื่อตัดสินว่า pass หรือ partial',
            },
            gaps: {
              type: 'array', items: { type: 'string' },
              description: 'สิ่งที่ยังขาดหรือไม่ถูกต้อง',
            },
            actions: {
              type: 'array', items: { type: 'string' },
              description: 'สิ่งที่ต้องทำเพื่อให้ผ่านข้อกำหนดนี้ เจาะจงและปฏิบัติได้',
            },
            severity: {
              type: 'string', enum: ['high', 'medium', 'low'],
              description: 'ความรุนแรงของช่องว่าง พิจารณาจากโทษตามกฎหมายและผลกระทบต่อเจ้าของข้อมูล',
            },
          },
          required: ['id', 'verdict', 'reason', 'evidence', 'gaps', 'actions', 'severity'],
        },
      },
      topRisks: {
        type: 'array', items: { type: 'string' },
        description: 'ความเสี่ยงสูงสุด 3-5 ข้อที่ควรแก้ก่อน เรียงตามความเร่งด่วน',
      },
    },
    required: ['documentSummary', 'scopeNote', 'results', 'topRisks'],
  },
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return NextResponse.json({ success: false, error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 })
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ success: false, error: 'ยังไม่ได้ตั้งค่า ANTHROPIC_API_KEY' }, { status: 503 })
  }

  try {
    const form = await req.formData()
    const files = form.getAll('files').filter((f): f is File => f instanceof File)
    const scope = String(form.get('scope') ?? '').trim()
    const notes = String(form.get('notes') ?? '').trim()

    if (!files.length && !notes) {
      return NextResponse.json(
        { success: false, error: 'กรุณาแนบเอกสารอย่างน้อย 1 ไฟล์ หรือกรอกข้อมูลที่ต้องการให้ตรวจ' },
        { status: 400 })
    }
    if (files.length > MAX_FILES) {
      return NextResponse.json({ success: false, error: `แนบได้สูงสุด ${MAX_FILES} ไฟล์ต่อครั้ง` }, { status: 400 })
    }

    const { blocks, skipped, names } = await readFiles(files)
    if (files.length && !blocks.length && !notes) {
      return NextResponse.json({ success: false, error: 'อ่านไฟล์ที่แนบไม่ได้', skipped }, { status: 400 })
    }
    const filesRead = blocks.length

    if (notes) {
      blocks.push({ type: 'text', text: `[ข้อมูลเพิ่มเติมจากผู้ส่ง]\n${notes.slice(0, 40000)}` })
    }

    // แบ่งข้อกำหนดเป็นชุดแล้วเรียกขนาน — ตรวจ 14 ข้อในคำขอเดียวใช้เวลาเกินขีดจำกัดของ serverless
    const BATCH = 3
    const batches: typeof CHECKLIST[] = []
    for (let i = 0; i < CHECKLIST.length; i += BATCH) batches.push(CHECKLIST.slice(i, i + BATCH))

    const context = (list: typeof CHECKLIST): Block => ({
      type: 'text',
      text: [
        'ตรวจเอกสารข้างต้นตามข้อกำหนดต่อไปนี้ให้ครบทุกข้อ แล้วเรียกเครื่องมือ submit_compliance_check',
        'ตรวจเฉพาะข้อกำหนดในรายการนี้เท่านั้น ห้ามเพิ่มข้ออื่น',
        '',
        list.map(c => `- ${c.id} | ${c.law} ${c.title}\n  เกณฑ์: ${c.criteria}`).join('\n'),
        '',
        scope ? `ขอบเขตที่ผู้ส่งต้องการให้เน้น: ${scope}` : '',
        files.length ? `ไฟล์ที่ได้รับ: ${names.join(', ')}` : 'ไม่มีไฟล์แนบ ตรวจจากข้อมูลที่กรอกมาเท่านั้น',
      ].filter(Boolean).join('\n'),
    })

    type Out = {
      documentSummary?: string; scopeNote?: string
      results?: unknown[]; topRisks?: string[]
    }

    /** เรียกหนึ่งชุด — ลองซ้ำหนึ่งครั้งหากผลถูกตัดกลางคันจนไม่มี tool_use */
    async function runBatch(list: typeof CHECKLIST, attempt = 1): Promise<Out | null> {
      try {
        const r = await client.messages.create({
          model: 'claude-sonnet-4-6',
          max_tokens: 10000,
          system: SYSTEM_PROMPT,
          tools: [OUTPUT_TOOL],
          tool_choice: { type: 'tool', name: 'submit_compliance_check' },
          messages: [{ role: 'user', content: [...blocks, context(list)] }],
        })
        const c = r.content.find(b => b.type === 'tool_use')
        if (c && c.type === 'tool_use') return c.input as Out
        console.error('[compliance-check] no tool_use', {
          ids: list.map(x => x.id), stop: r.stop_reason, attempt,
        })
      } catch (e) {
        console.error('[compliance-check] batch error', list.map(x => x.id), (e as Error).message)
      }
      return attempt < 2 ? runBatch(list, attempt + 1) : null
    }

    const settled = await Promise.all(batches.map(list => runBatch(list)))
    const parts = settled.filter((p): p is Out => p !== null)

    if (!parts.length) {
      return NextResponse.json({ success: false, error: 'ระบบตรวจไม่สำเร็จ กรุณาลองใหม่' }, { status: 502 })
    }

    // รวมผลจากทุกชุด และคงลำดับตาม CHECKLIST เพื่อให้อ่านเรียงตามมาตรา
    const merged = parts.flatMap(p => p.results ?? []) as { id: string }[]
    const order = new Map(CHECKLIST.map((c, i) => [c.id, i]))
    merged.sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99))

    const missing = CHECKLIST.filter(c => !merged.some(r => r.id === c.id))
    const output = {
      documentSummary: parts.find(p => p.documentSummary)?.documentSummary ?? '',
      scopeNote: [
        ...new Set(parts.map(p => p.scopeNote).filter(Boolean) as string[]),
      ].join(' '),
      results: merged,
      topRisks: [...new Set(parts.flatMap(p => p.topRisks ?? []))].slice(0, 6),
      incomplete: missing.map(c => `${c.law} ${c.title}`),
    }

    // บันทึกเฉพาะเมตาดาต้า ไม่บันทึกเนื้อหาเอกสาร
    await audit({
      actor: session.user?.email ?? 'unknown',
      action: 'compliance.check',
      target: scope || 'ตรวจทั่วไป',
      detail: `${files.length} ไฟล์`,
      ip: maskIp(req.headers.get('x-forwarded-for')),
    })

    return NextResponse.json({
      success: true,
      ...output,
      checklist: CHECKLIST,
      skipped,
      filesRead,
      fileNames: names,
    })
  } catch (err) {
    console.error('[compliance-check]', err)
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 })
  }
}
