import 'server-only'
import { createHmac, timingSafeEqual } from 'crypto'
import { getRedisClient } from './user-store'

/**
 * ทะเบียนพนักงานสำหรับยืนยันตัวตนก่อนอ่านประกาศความเป็นส่วนตัว
 *
 * หลักเก็บเท่าที่จำเป็นตาม ม.22 — ระบบไม่เก็บอีเมลหรือเบอร์โทรศัพท์ในรูปแบบที่อ่านได้
 * เก็บเฉพาะค่าแฮชของตัวระบุ พร้อมชื่อและแผนกเท่าที่จำเป็นต่อการรายงานผลให้ DPO
 * ตัวระบุที่ผู้ใช้กรอกเข้ามาจะถูกแฮชแล้วนำไปเทียบ ไม่ถูกบันทึกลงที่ใดเลย
 *
 * Key: employees — hash { <idHash>: { name, dept } }
 */

const KEY = 'employees'

function secret(): string {
  return process.env.NEXTAUTH_SECRET ?? 'rbf-pdpa-fallback-secret'
}

/**
 * ทำให้ตัวระบุอยู่ในรูปแบบเดียวกันก่อนแฮช
 *
 * ใช้อีเมลบริษัทหรือรหัสพนักงาน มิใช่เบอร์โทรศัพท์
 * เบอร์โทรศัพท์เป็นข้อมูลส่วนบุคคลที่ใช้ติดต่อผู้ถือได้โดยตรงและติดตัวไปแม้พ้นสภาพ
 * ส่วนรหัสพนักงานเป็นตัวระบุที่บริษัทออกให้เพื่อการนี้อยู่แล้ว
 * จึงเป็นตัวเลือกที่กระทบสิทธิน้อยกว่าตามหลักเก็บเท่าที่จำเป็น ม.22
 */
export function normaliseIdentifier(raw: string): { kind: 'email' | 'empcode' | null; value: string } {
  const s = raw.trim()
  if (!s) return { kind: null, value: '' }

  if (s.includes('@')) {
    return { kind: 'email', value: s.toLowerCase() }
  }

  // รหัสพนักงาน — ตัดช่องว่างและอักขระคั่น แล้วทำให้เป็นตัวพิมพ์ใหญ่เพื่อให้เทียบได้เสมอ
  const code = s.toUpperCase().replace(/[\s._]/g, '')
  if (!/^[A-Z0-9][A-Z0-9\-/]{2,19}$/.test(code)) return { kind: null, value: '' }
  return { kind: 'empcode', value: code }
}

export function hashIdentifier(normalised: string): string {
  return createHmac('sha256', secret()).update(normalised).digest('hex').slice(0, 32)
}

/**
 * ทะเบียนพนักงานเก็บเฉพาะแผนก มิได้เก็บชื่อ
 *
 * แผนกจำเป็นเพราะใช้กำหนดขอบเขตสิทธิ์แก้ไขทะเบียนและใช้ติดตามเรื่องเมื่อมีการแจ้งเหตุ
 * ส่วนชื่อไม่จำเป็นต่อการทำงานใด ๆ ของระบบ การยืนยันตัวตนใช้ค่าแฮชของรหัสพนักงาน
 * และหลักฐานการรับทราบตาม ม.23 ผูกกับค่าแฮชนั้น ซึ่งฝ่ายบุคคลเทียบกลับได้จากทะเบียนของตน
 * จึงตัดชื่อออกตามหลักเก็บเท่าที่จำเป็นใน ม.22
 */
export interface EmployeeRecord {
  dept: string
}

export async function findEmployee(rawIdentifier: string): Promise<
  { ok: true; idHash: string; employee: EmployeeRecord } | { ok: false; reason: 'format' | 'not_found' | 'unavailable' }
> {
  const { kind, value } = normaliseIdentifier(rawIdentifier)
  if (!kind) return { ok: false, reason: 'format' }

  const redis = getRedisClient()
  if (!redis) return { ok: false, reason: 'unavailable' }

  const idHash = hashIdentifier(value)
  try {
    const raw = await redis.hget(KEY, idHash)
    if (!raw) return { ok: false, reason: 'not_found' }
    return { ok: true, idHash, employee: JSON.parse(raw) as EmployeeRecord }
  } catch (e) {
    console.error('[employee-store] find', (e as Error).message)
    return { ok: false, reason: 'unavailable' }
  }
}

/** อ่านข้อมูลพนักงานจากค่าแฮชที่ได้จากโทเคน ใช้ตรวจว่าแก้ไขในขอบเขตแผนกตนเองหรือไม่ */
export async function employeeByHash(idHash: string): Promise<EmployeeRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  try {
    const raw = await redis.hget(KEY, idHash)
    return raw ? (JSON.parse(raw) as EmployeeRecord) : null
  } catch (e) {
    console.error('[employee-store] byHash', (e as Error).message)
    return null
  }
}

export interface RosterRow {
  identifier: string
  name: string
  dept: string
}

/** นำเข้าทะเบียนพนักงาน — เก็บเฉพาะค่าแฮช ไม่เก็บตัวระบุที่อ่านได้ */
export async function importRoster(rows: RosterRow[]): Promise<{ added: number; invalid: string[] }> {
  const redis = getRedisClient()
  if (!redis) return { added: 0, invalid: ['ระบบจัดเก็บยังไม่พร้อมใช้งาน'] }

  const payload: Record<string, string> = {}
  const invalid: string[] = []

  for (const r of rows) {
    const { kind, value } = normaliseIdentifier(r.identifier ?? '')
    if (!kind) { invalid.push(r.identifier ?? '(ว่าง)'); continue }
    // ไม่บันทึกชื่อที่ส่งมาในไฟล์นำเข้า แม้จะมีคอลัมน์ชื่ออยู่ก็ตาม
    payload[hashIdentifier(value)] = JSON.stringify({
      dept: (r.dept ?? '').trim() || 'ไม่ระบุแผนก',
    })
  }

  const added = Object.keys(payload).length
  if (added) await redis.hset(KEY, payload)
  return { added, invalid }
}

export async function rosterSize(): Promise<number> {
  const redis = getRedisClient()
  if (!redis) return 0
  try { return await redis.hlen(KEY) } catch { return 0 }
}

export async function clearRoster(): Promise<void> {
  const redis = getRedisClient()
  if (redis) await redis.del(KEY)
}

// ── โทเคนชั่วคราวสำหรับการอ่านหนึ่งรอบ ────────────────────────────
// ไม่ใช้คุกกี้เซสชัน เพราะหน้านี้เป็นหน้าสาธารณะและต้องการเก็บข้อมูลให้น้อยที่สุด

const TOKEN_TTL_MS = 2 * 60 * 60 * 1000 // 2 ชั่วโมง

export function issueToken(idHash: string): string {
  const exp = Date.now() + TOKEN_TTL_MS
  const body = `${idHash}.${exp}`
  const sig = createHmac('sha256', secret()).update(body).digest('hex').slice(0, 32)
  return `${body}.${sig}`
}

export function verifyToken(token: string): string | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [idHash, expStr, sig] = parts
  const expected = createHmac('sha256', secret()).update(`${idHash}.${expStr}`).digest('hex').slice(0, 32)
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  } catch {
    return null
  }
  if (Number(expStr) < Date.now()) return null
  return idHash
}
