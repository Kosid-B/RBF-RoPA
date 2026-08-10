import 'server-only'
import { createHmac } from 'crypto'
import { getRedisClient } from './user-store'

/**
 * บทความให้ความรู้ PDPA — AI ร่าง → DPO อนุมัติ → เผยแพร่บนหน้าแรก → พนักงานให้ดาว
 *
 * Key: articles          hash { <id>: Article(JSON) }
 * Key: article:rate:<id> hash { <voterHash>: <1-5> }   หนึ่งคนหนึ่งเสียงต่อบทความ
 *
 * การให้ดาวเก็บเฉพาะค่าแฮชของตัวระบุผู้ให้ ไม่เก็บว่าใครให้กี่ดาวในรูปแบบที่อ่านได้
 * เพราะความเห็นต่อบทความไม่จำเป็นต้องระบุตัวบุคคล ตามหลักเก็บเท่าที่จำเป็น ม.22
 */

const KEY = 'articles'
const RATE_KEY = (id: string) => `article:rate:${id}`
/**
 * ชุดผู้ที่เคยให้คะแนนอย่างน้อยหนึ่งบทความ
 * เก็บแยกจากคะแนนรายบทความ เพื่อให้นับจำนวนผู้มีส่วนร่วมที่ไม่ซ้ำได้
 * โดยไม่ต้องผูกว่าใครให้คะแนนบทความใด
 */
const PARTICIPANT_KEY = 'article:participants'

export type ArticleStatus = 'draft' | 'published' | 'rejected'

export interface Article {
  id: string
  title: string
  summary: string
  /** เนื้อหาแบบ Markdown อย่างง่าย — หัวข้อขึ้นต้นด้วย ## และรายการด้วย - */
  body: string
  law: string
  tags: string[]
  status: ArticleStatus
  createdAt: string
  createdBy: 'ai' | string
  reviewedAt: string | null
  reviewedBy: string | null
  reviewNote: string
  publishedAt: string | null
}

export interface RatingSummary {
  count: number
  average: number
  /** จำนวนผู้ให้ในแต่ละระดับดาว 1–5 */
  distribution: [number, number, number, number, number]
}

function secret() {
  return process.env.NEXTAUTH_SECRET ?? 'rbf-pdpa-fallback-secret'
}

export function voterHash(idHash: string, articleId: string): string {
  return createHmac('sha256', secret()).update(`${idHash}:${articleId}`).digest('hex').slice(0, 24)
}

export async function listArticles(status?: ArticleStatus): Promise<Article[]> {
  const redis = getRedisClient()
  if (!redis) return []
  try {
    const all = await redis.hgetall(KEY)
    return Object.values(all ?? {})
      .map(v => { try { return JSON.parse(v as string) as Article } catch { return null } })
      .filter((a): a is Article => a !== null && (!status || a.status === status))
      .sort((a, b) => (b.publishedAt ?? b.createdAt).localeCompare(a.publishedAt ?? a.createdAt))
  } catch (e) {
    console.error('[article-store] list', (e as Error).message)
    return []
  }
}

export async function getArticle(id: string): Promise<Article | null> {
  const redis = getRedisClient()
  if (!redis) return null
  try {
    const raw = await redis.hget(KEY, id)
    return raw ? (JSON.parse(raw) as Article) : null
  } catch { return null }
}

export async function saveArticle(a: Article): Promise<void> {
  const redis = getRedisClient()
  if (!redis) throw new Error('ระบบจัดเก็บยังไม่พร้อมใช้งาน')
  await redis.hset(KEY, { [a.id]: JSON.stringify(a) })
}

export async function reviewArticle(
  id: string, approve: boolean, note: string, by: string,
): Promise<Article | null> {
  const a = await getArticle(id)
  if (!a) return null
  const now = new Date().toISOString()
  const next: Article = {
    ...a,
    status: approve ? 'published' : 'rejected',
    reviewedAt: now,
    reviewedBy: by,
    reviewNote: note.trim(),
    publishedAt: approve ? (a.publishedAt ?? now) : null,
  }
  await saveArticle(next)
  return next
}

export async function rateArticle(
  articleId: string, idHash: string, stars: number,
): Promise<RatingSummary | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const s = Math.round(stars)
  if (s < 1 || s > 5) return null
  await redis.hset(RATE_KEY(articleId), { [voterHash(idHash, articleId)]: String(s) })
  await redis.sadd(PARTICIPANT_KEY, idHash)
  return getRatings(articleId)
}

/** จำนวนพนักงานที่เคยให้คะแนนอย่างน้อยหนึ่งบทความ (ไม่นับซ้ำ) */
export async function participantCount(): Promise<number> {
  const redis = getRedisClient()
  if (!redis) return 0
  try { return await redis.scard(PARTICIPANT_KEY) } catch { return 0 }
}

export async function getMyRating(articleId: string, idHash: string): Promise<number | null> {
  const redis = getRedisClient()
  if (!redis) return null
  try {
    const v = await redis.hget(RATE_KEY(articleId), voterHash(idHash, articleId))
    return v ? Number(v) : null
  } catch { return null }
}

export async function getRatings(articleId: string): Promise<RatingSummary> {
  const empty: RatingSummary = { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] }
  const redis = getRedisClient()
  if (!redis) return empty
  try {
    const all = await redis.hgetall(RATE_KEY(articleId))
    const values = Object.values(all ?? {}).map(v => Number(v)).filter(n => n >= 1 && n <= 5)
    if (!values.length) return empty
    const distribution: RatingSummary['distribution'] = [0, 0, 0, 0, 0]
    values.forEach(v => { distribution[v - 1]++ })
    return {
      count: values.length,
      average: Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10,
      distribution,
    }
  } catch { return empty }
}

export function newArticleId(): string {
  return `a${Date.now().toString(36)}`
}
