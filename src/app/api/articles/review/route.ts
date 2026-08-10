import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import { listArticles, reviewArticle, getRatings, saveArticle, getArticle } from '@/lib/article-store'

export const dynamic = 'force-dynamic'
export const revalidate = 0

async function requireDpo() {
  const s = await getServerSession(authOptions)
  const role = (s?.user as { role?: string } | undefined)?.role
  return role === 'admin' || role === 'dpo' ? s : null
}

/** บทความทุกสถานะสำหรับ DPO */
export async function GET() {
  if (!(await requireDpo())) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }
  const all = await listArticles()
  const withRatings = await Promise.all(all.map(async a => ({ ...a, rating: await getRatings(a.id) })))
  return NextResponse.json({ articles: withRatings })
}

/** อนุมัติหรือไม่อนุมัติ พร้อมแก้ไขเนื้อหาก่อนเผยแพร่ได้ */
export async function POST(req: Request) {
  const session = await requireDpo()
  if (!session) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const { id, approve, note, title, summary, body } = (await req.json()) as {
    id?: string; approve?: boolean; note?: string
    title?: string; summary?: string; body?: string
  }
  if (!id || typeof approve !== 'boolean') {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }

  // DPO แก้เนื้อหาได้ก่อนอนุมัติ — บทความจาก AI ต้องผ่านการตรวจของมนุษย์เสมอ
  if (title || summary || body) {
    const cur = await getArticle(id)
    if (!cur) return NextResponse.json({ error: 'ไม่พบบทความ' }, { status: 404 })
    await saveArticle({
      ...cur,
      title: title ?? cur.title,
      summary: summary ?? cur.summary,
      body: body ?? cur.body,
      createdBy: cur.createdBy === 'ai' ? `ai · แก้ไขโดย ${session.user?.email}` : cur.createdBy,
    })
  }

  const updated = await reviewArticle(id, approve, note ?? '', session.user?.email ?? 'unknown')
  if (!updated) return NextResponse.json({ error: 'ไม่พบบทความ' }, { status: 404 })

  await audit({
    actor: session.user?.email ?? 'unknown',
    action: approve ? 'article.approve' : 'article.reject',
    target: id,
    detail: updated.title,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({ ok: true, article: updated })
}
