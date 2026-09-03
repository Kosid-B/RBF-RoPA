import 'server-only'
import { getRedisClient } from './user-store'

/**
 * การแก้ไขทะเบียนบันทึกรายการประมวลผลโดยเจ้าของกิจกรรม
 *
 * เก็บเป็นชั้นทับ (override) แยกจากไฟล์ต้นฉบับ มิได้เขียนทับข้อมูลเดิม
 * เพื่อให้ยังเทียบได้เสมอว่าค่าเดิมคืออะไร ใครแก้ และแก้เมื่อใด
 * ซึ่งจำเป็นเพราะ ม.39 ให้ทะเบียนนี้เป็นหลักฐานที่ต้องพร้อมให้ตรวจสอบ
 * หากแก้ทับโดยไม่มีร่องรอย จะพิสูจน์ความถูกต้องย้อนหลังไม่ได้
 *
 * Key: ropa:edits — hash { <activityId>: RopaEdit(JSON) }
 */

const KEY = 'ropa:edits'

/** ช่องที่เจ้าของกิจกรรมแก้ไขได้ — ไม่รวมฐานกฎหมาย เพราะเป็นดุลพินิจของ DPO ตาม ม.41 */
export const EDITABLE_FIELDS = [
  'purpose', 'dataSubject', 'dataTypes', 'recipients',
  'retention', 'securityMeasures', 'storageLocation',
] as const
export type EditableField = typeof EDITABLE_FIELDS[number]

export const FIELD_LABEL: Record<EditableField, string> = {
  purpose:          'วัตถุประสงค์',
  dataSubject:      'เจ้าของข้อมูล',
  dataTypes:        'ประเภทข้อมูลที่เก็บ',
  recipients:       'ผู้รับข้อมูล',
  retention:        'ระยะเวลาเก็บ',
  securityMeasures: 'มาตรการรักษาความมั่นคงปลอดภัย',
  storageLocation:  'สถานที่จัดเก็บ',
}

export interface RopaEdit {
  id: string
  dept: string
  /** ค่าที่แก้ไขแล้ว เฉพาะช่องที่ถูกแก้ */
  values: Partial<Record<EditableField, string>>
  /** ค่าเดิมก่อนแก้ครั้งแรก ใช้ย้อนกลับและใช้เทียบเวลาตรวจสอบ */
  original: Partial<Record<EditableField, string>>
  /** ค่าอ้างอิงของผู้แก้แบบย้อนกลับไม่ได้ ระบบไม่ทราบว่าเป็นผู้ใด */
  byHash: string
  byDept: string
  at: string
  /** DPO ตรวจแล้วหรือยัง — การแก้ไขมีผลทันที การตรวจเป็นการสอบทานย้อนหลัง */
  reviewed: boolean
  reviewedBy: string
  reviewedAt: string | null
}

export async function getRopaEdits(): Promise<Record<string, RopaEdit>> {
  const redis = getRedisClient()
  if (!redis) return {}
  try {
    const raw = await redis.hgetall(KEY)
    const out: Record<string, RopaEdit> = {}
    for (const [k, v] of Object.entries(raw ?? {})) {
      try { out[k] = JSON.parse(v as string) } catch { /* ข้ามรายการที่เสีย */ }
    }
    return out
  } catch (e) {
    console.error('[ropa-edit-store] get', (e as Error).message)
    return {}
  }
}

export async function saveRopaEdit(
  id: string,
  dept: string,
  patch: Partial<Record<EditableField, string>>,
  originalNow: Partial<Record<EditableField, string>>,
  byHash: string,
  byDept: string,
): Promise<RopaEdit | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const cur = (await getRopaEdits())[id]

  // เก็บค่าเดิมไว้เฉพาะครั้งแรกที่แก้แต่ละช่อง มิฉะนั้นค่าเดิมจะถูกเขียนทับด้วยค่าที่แก้ไปแล้ว
  const original = { ...(cur?.original ?? {}) }
  for (const f of Object.keys(patch) as EditableField[]) {
    if (!(f in original)) original[f] = originalNow[f] ?? ''
  }

  const rec: RopaEdit = {
    id,
    dept,
    values: { ...(cur?.values ?? {}), ...patch },
    original,
    byHash,
    byDept,
    at: new Date().toISOString(),
    reviewed: false,
    reviewedBy: '',
    reviewedAt: null,
  }
  await redis.hset(KEY, { [id]: JSON.stringify(rec) })
  return rec
}

/** DPO รับทราบการแก้ไข */
export async function markReviewed(id: string, by: string): Promise<RopaEdit | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const cur = (await getRopaEdits())[id]
  if (!cur) return null
  const rec: RopaEdit = { ...cur, reviewed: true, reviewedBy: by, reviewedAt: new Date().toISOString() }
  await redis.hset(KEY, { [id]: JSON.stringify(rec) })
  return rec
}

/** DPO ย้อนกลับเป็นค่าเดิม */
export async function revertRopaEdit(id: string): Promise<boolean> {
  const redis = getRedisClient()
  if (!redis) return false
  await redis.hdel(KEY, id)
  return true
}

/** รวมค่าที่แก้ไขเข้ากับข้อมูลต้นฉบับ */
export function applyEdits<T extends { id: string }>(rows: T[], edits: Record<string, RopaEdit>): T[] {
  return rows.map(r => {
    const e = edits[r.id]
    return e ? { ...r, ...e.values } : r
  })
}
