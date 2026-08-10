import 'server-only'
import { getRedisClient } from './user-store'

/**
 * บันทึกผลการทบทวนฐานกฎหมายของ DPO
 * Key: lawbasis:review  →  hash { [activityId]: ReviewDecision(JSON) }
 */

export type Verdict = 'approved' | 'reverted' | 'pending'

export interface ReviewDecision {
  id: string
  verdict: Verdict
  note: string
  by: string
  at: string
}

const KEY = 'lawbasis:review'

export async function getDecisions(): Promise<Record<string, ReviewDecision>> {
  const redis = getRedisClient()
  if (!redis) return {}
  try {
    const raw = await redis.hgetall(KEY)
    const out: Record<string, ReviewDecision> = {}
    for (const [k, v] of Object.entries(raw ?? {})) {
      try { out[k] = JSON.parse(v as string) } catch { /* ข้ามรายการที่เสีย */ }
    }
    return out
  } catch (e) {
    console.error('[review-store] getDecisions', (e as Error).message)
    return {}
  }
}

export async function setDecision(
  id: string,
  verdict: Verdict,
  note: string,
  by: string,
): Promise<ReviewDecision | null> {
  const redis = getRedisClient()
  if (!redis) return null

  if (verdict === 'pending') {
    await redis.hdel(KEY, id)
    return { id, verdict, note: '', by, at: new Date().toISOString() }
  }

  const decision: ReviewDecision = {
    id, verdict, note: note.trim(), by, at: new Date().toISOString(),
  }
  await redis.hset(KEY, { [id]: JSON.stringify(decision) })
  return decision
}
