import { NextResponse } from 'next/server'
import { verifyToken } from '@/lib/employee-store'
import { listArticles, getRatings, rateArticle, getMyRating, participantCount } from '@/lib/article-store'

export const dynamic = 'force-dynamic'
export const revalidate = 0

/** รายการบทความที่เผยแพร่แล้ว พร้อมคะแนนรวม — เปิดให้ทุกคนอ่านได้ */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const token = url.searchParams.get('token') ?? ''
  const idHash = token ? verifyToken(token) : null

  const articles = await listArticles('published')
  const withRatings = await Promise.all(articles.map(async a => ({
    ...a,
    rating: await getRatings(a.id),
    myRating: idHash ? await getMyRating(a.id, idHash) : null,
  })))

  // ค่าสถิติภาพรวมสำหรับแสดงการมีส่วนร่วมบนหน้าแรก
  const rated = withRatings.filter(a => a.rating.count > 0)
  const totalVotes = rated.reduce((s, a) => s + a.rating.count, 0)
  const overall = totalVotes
    ? Math.round((rated.reduce((s, a) => s + a.rating.average * a.rating.count, 0) / totalVotes) * 10) / 10
    : 0

  return NextResponse.json({
    articles: withRatings,
    engagement: {
      articleCount: withRatings.length,
      ratedCount: rated.length,
      totalVotes,
      overallAverage: overall,
      participants: await participantCount(),
    },
    verified: !!idHash,
  })
}

/** ให้ดาว 1–5 — ต้องยืนยันว่าเป็นพนักงานก่อน */
export async function POST(req: Request) {
  let body: { token?: string; articleId?: string; stars?: number }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }

  const idHash = verifyToken(body.token ?? '')
  if (!idHash) {
    return NextResponse.json(
      { ok: false, error: 'กรุณายืนยันตัวตนด้วยอีเมลบริษัทหรือรหัสพนักงานก่อนให้คะแนน' },
      { status: 401 })
  }
  if (!body.articleId || !body.stars) {
    return NextResponse.json({ ok: false, error: 'ข้อมูลไม่ครบ' }, { status: 400 })
  }

  const rating = await rateArticle(body.articleId, idHash, body.stars)
  if (!rating) {
    return NextResponse.json({ ok: false, error: 'ให้คะแนนไม่สำเร็จ' }, { status: 400 })
  }
  return NextResponse.json({ ok: true, rating })
}
