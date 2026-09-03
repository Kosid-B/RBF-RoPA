import 'server-only'
import { createHash } from 'crypto'
import { getRedisClient } from './user-store'

/**
 * ทะเบียนการใช้สิทธิคัดค้านตาม ม.32
 *
 * หลักที่ระบบยึด: เมื่อได้รับคำคัดค้าน ผู้ควบคุมข้อมูลต้องระงับการประมวลผลไว้ก่อน
 * จนกว่าจะพิสูจน์ได้ว่ามีเหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่าสิทธิของเจ้าของข้อมูล
 * ระบบจึงตั้งสถานะเริ่มต้นเป็น "ระงับการประมวลผล" โดยอัตโนมัติ มิใช่ "รอพิจารณา"
 * เพราะภาระการพิสูจน์อยู่ที่ผู้ควบคุมข้อมูล ไม่ใช่เจ้าของข้อมูล
 *
 * Key: objections — hash { <id>: ObjectionRecord(JSON) }
 */

const KEY = 'objections'

export const OBJECTION_STATUSES = ['suspended', 'overridden', 'upheld', 'withdrawn'] as const
export type ObjectionStatus = typeof OBJECTION_STATUSES[number]

export const STATUS_LABEL: Record<ObjectionStatus, string> = {
  suspended:  'ระงับการประมวลผลระหว่างพิจารณา',
  overridden: 'ยกคำคัดค้าน — มีเหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่า',
  upheld:     'รับคำคัดค้าน — ยุติการประมวลผล',
  withdrawn:  'เจ้าของข้อมูลถอนคำคัดค้าน',
}

/** สถานะที่ยังมีผลระงับการประมวลผลอยู่ */
export function isBlocking(s: ObjectionStatus): boolean {
  return s === 'suspended' || s === 'upheld'
}

export interface ObjectionRecord {
  id: string
  /** รหัสกิจกรรมในทะเบียน RoPA ที่ถูกคัดค้าน */
  activityId: string
  activityName: string
  dept: string
  /**
   * ตัวระบุผู้ยื่นแบบแฮช — ไม่เก็บอีเมลหรือเบอร์โทรดิบ
   * ใช้เพื่อกันการยื่นซ้ำและให้ผู้ยื่นตรวจสถานะของตนเองได้เท่านั้น
   */
  subjectHash: string
  /** ช่องทางติดต่อกลับที่ผู้ยื่นเลือกให้เก็บ อาจว่างได้ */
  contactNote: string
  reason: string
  status: ObjectionStatus
  createdAt: string
  /** เหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่า — บังคับเมื่อยกคำคัดค้าน */
  grounds: string
  decidedBy: string
  decidedAt: string | null
}

function hashSubject(raw: string): string {
  const secret = process.env.NEXTAUTH_SECRET ?? 'dev-secret'
  return createHash('sha256').update(secret + '|' + raw.trim().toLowerCase()).digest('hex').slice(0, 24)
}
export { hashSubject }

export async function getObjections(): Promise<Record<string, ObjectionRecord>> {
  const redis = getRedisClient()
  if (!redis) return {}
  try {
    const raw = await redis.hgetall(KEY)
    const out: Record<string, ObjectionRecord> = {}
    for (const [k, v] of Object.entries(raw ?? {})) {
      try { out[k] = JSON.parse(v as string) } catch { /* ข้ามรายการที่เสีย */ }
    }
    return out
  } catch (e) {
    console.error('[objection-store] get', (e as Error).message)
    return {}
  }
}

/** รหัสกิจกรรมที่ถูกระงับการประมวลผลอยู่ในขณะนี้ */
export async function blockedActivities(): Promise<Record<string, number>> {
  const all = await getObjections()
  const out: Record<string, number> = {}
  Object.values(all).forEach(o => {
    if (isBlocking(o.status)) out[o.activityId] = (out[o.activityId] ?? 0) + 1
  })
  return out
}

export async function createObjection(
  input: Pick<ObjectionRecord, 'activityId' | 'activityName' | 'dept' | 'reason' | 'contactNote'>,
  identifier: string,
): Promise<ObjectionRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null

  const subjectHash = hashSubject(identifier)
  const existing = Object.values(await getObjections()).find(
    o => o.activityId === input.activityId && o.subjectHash === subjectHash && isBlocking(o.status))
  if (existing) return existing

  const id = `OBJ-${subjectHash.slice(0, 6)}-${input.activityId}`
  const rec: ObjectionRecord = {
    id,
    ...input,
    subjectHash,
    // ระงับทันทีที่รับคำคัดค้าน ไม่รอการพิจารณา
    status: 'suspended',
    createdAt: new Date().toISOString(),
    grounds: '',
    decidedBy: '',
    decidedAt: null,
  }
  await redis.hset(KEY, { [id]: JSON.stringify(rec) })
  return rec
}

export async function decideObjection(
  id: string,
  status: ObjectionStatus,
  grounds: string,
  by: string,
): Promise<ObjectionRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const cur = (await getObjections())[id]
  if (!cur) return null

  /**
   * ลบช่องทางติดต่อกลับเมื่อตัดสินเรื่องแล้ว
   * เก็บไว้ได้เท่าที่จำเป็นต่อการแจ้งผลตาม ม.32 เมื่อแจ้งผลแล้วจึงหมดความจำเป็น
   * การเก็บต่อไปขัดกับหลักเก็บเท่าที่จำเป็นใน ม.22
   */
  const rec: ObjectionRecord = {
    ...cur,
    status,
    grounds: status === 'overridden' ? grounds : cur.grounds,
    contactNote: '',
    decidedBy: by,
    decidedAt: new Date().toISOString(),
  }
  await redis.hset(KEY, { [id]: JSON.stringify(rec) })
  return rec
}
