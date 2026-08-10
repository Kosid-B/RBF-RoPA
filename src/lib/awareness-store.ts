import 'server-only'
import { getRedisClient } from './user-store'
import type { EmployeeRecord } from './employee-store'

/**
 * บันทึกการเปิดอ่านประกาศความเป็นส่วนตัวของพนักงาน เพื่อประเมิน PDPA Awareness
 *
 * ฐานกฎหมายของกิจกรรมนี้เอง: ม.24(5) ประโยชน์โดยชอบด้วยกฎหมาย
 * บริษัทมีหน้าที่พิสูจน์ได้ว่าได้แจ้งเจ้าของข้อมูลตาม ม.23 แล้วจริง
 * บันทึกนี้คือหลักฐานนั้น จึงต้องแจ้งพนักงานให้ทราบก่อนเก็บ และเก็บเท่าที่จำเป็น
 *
 * ข้อมูลที่เก็บ: ค่าแฮชของตัวระบุ ชื่อ แผนก เวลาที่เปิด เวลาที่อ่านจริง
 *                สัดส่วนการเลื่อนอ่าน และการกดรับทราบ
 * ไม่เก็บ: อีเมล เบอร์โทรศัพท์ หมายเลขไอพี หรือข้อมูลอุปกรณ์
 *
 * Key: awareness:sessions — hash { <idHash>: AwarenessRecord(JSON) }
 */

const KEY = 'awareness:sessions'

/** เกณฑ์ถือว่าอ่านอย่างมีคุณภาพ */
export const MIN_SECONDS = 90
export const MIN_SCROLL = 0.8

export interface AwarenessRecord {
  idHash: string
  name: string
  dept: string
  subject: string
  firstOpenedAt: string
  lastActiveAt: string
  /** เวลาที่หน้าถูกเปิดและมองเห็นอยู่จริง สะสมข้ามรอบ (วินาที) */
  activeSeconds: number
  /** สัดส่วนความลึกที่เลื่อนอ่านมากที่สุด 0–1 */
  maxScroll: number
  opens: number
  acknowledgedAt: string | null
}

export interface AwarenessSummary extends AwarenessRecord {
  quality: 'complete' | 'partial' | 'skimmed'
}

function classify(r: AwarenessRecord): AwarenessSummary['quality'] {
  if (r.acknowledgedAt && r.activeSeconds >= MIN_SECONDS && r.maxScroll >= MIN_SCROLL) return 'complete'
  if (r.activeSeconds >= MIN_SECONDS / 3 || r.maxScroll >= 0.4) return 'partial'
  return 'skimmed'
}

export const QUALITY_LABEL = {
  complete: 'อ่านครบและรับทราบ',
  partial:  'อ่านบางส่วน',
  skimmed:  'เปิดผ่าน',
} as const

export const QUALITY_COLOR = {
  complete: '#166534',
  partial:  '#92400e',
  skimmed:  '#cc1e1e',
} as const

async function read(idHash: string): Promise<AwarenessRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  try {
    const raw = await redis.hget(KEY, idHash)
    return raw ? (JSON.parse(raw) as AwarenessRecord) : null
  } catch (e) {
    console.error('[awareness] read', (e as Error).message)
    return null
  }
}

/** เริ่มรอบการอ่านใหม่ — สร้างบันทึกถ้ายังไม่มี */
export async function openSession(
  idHash: string, employee: EmployeeRecord, subject: string,
): Promise<AwarenessRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const now = new Date().toISOString()
  const prev = await read(idHash)

  const rec: AwarenessRecord = prev
    ? { ...prev, subject, lastActiveAt: now, opens: prev.opens + 1, name: employee.name, dept: employee.dept }
    : {
        idHash, name: employee.name, dept: employee.dept, subject,
        firstOpenedAt: now, lastActiveAt: now,
        activeSeconds: 0, maxScroll: 0, opens: 1, acknowledgedAt: null,
      }

  await redis.hset(KEY, { [idHash]: JSON.stringify(rec) })
  return rec
}

/**
 * อัปเดตความคืบหน้าการอ่าน
 * deltaSeconds ถูกจำกัดไม่ให้เกิน 60 วินาทีต่อครั้ง เพื่อกันการส่งค่าเกินจริง
 */
export async function trackProgress(
  idHash: string,
  deltaSeconds: number,
  scroll: number,
  acknowledge: boolean,
): Promise<AwarenessRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const prev = await read(idHash)
  if (!prev) return null

  const delta = Math.max(0, Math.min(60, Math.round(deltaSeconds || 0)))
  const rec: AwarenessRecord = {
    ...prev,
    lastActiveAt: new Date().toISOString(),
    activeSeconds: Math.min(prev.activeSeconds + delta, 60 * 60 * 4),
    maxScroll: Math.max(prev.maxScroll, Math.min(1, Math.max(0, scroll || 0))),
    acknowledgedAt: acknowledge ? (prev.acknowledgedAt ?? new Date().toISOString()) : prev.acknowledgedAt,
  }
  await redis.hset(KEY, { [idHash]: JSON.stringify(rec) })
  return rec
}

export async function listAwareness(): Promise<AwarenessSummary[]> {
  const redis = getRedisClient()
  if (!redis) return []
  try {
    const all = await redis.hgetall(KEY)
    return Object.values(all ?? {})
      .map(v => { try { return JSON.parse(v as string) as AwarenessRecord } catch { return null } })
      .filter((r): r is AwarenessRecord => r !== null)
      .map(r => ({ ...r, quality: classify(r) }))
      .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))
  } catch (e) {
    console.error('[awareness] list', (e as Error).message)
    return []
  }
}
