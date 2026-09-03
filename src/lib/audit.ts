import 'server-only'
import { getRedisClient } from './user-store'

/**
 * Audit Trail — ตรวจสอบย้อนหลังการเข้าถึงและแก้ไขข้อมูลส่วนบุคคล
 * ตามประกาศกระทรวงดิจิทัลฯ เรื่องมาตรฐานการรักษาความมั่นคงปลอดภัยของข้อมูลส่วนบุคคล พ.ศ. 2563
 * และ ม.37(1) พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
 *
 * Key: audit:log — Redis list เก็บล่าสุดไว้ด้านหน้า
 *
 * ข้อควรระวังตาม ม.22 เก็บเท่าที่จำเป็น
 *  - บันทึกเฉพาะอีเมลผู้กระทำ การกระทำ และเป้าหมาย ไม่บันทึกเนื้อหาข้อมูลส่วนบุคคลที่ถูกเข้าถึง
 *  - เก็บ IP แบบตัดท่อนสุดท้ายออก เพื่อสืบหาต้นทางได้โดยไม่ระบุตัวบุคคลแม่นยำเกินจำเป็น
 *  - จำกัดจำนวนรายการไม่ให้เก็บสะสมไม่มีที่สิ้นสุด
 */

const KEY = 'audit:log'
const MAX_ENTRIES = 5000

export type AuditAction =
  | 'auth.register'
  | 'user.role_change'
  | 'user.delete'
  | 'ropa.assess'
  | 'lawbasis.review'
  | 'lia.stage_change'
  | 'lia.ai_assess'
  | 'lia.approve'
  | 'compliance.check'
  | 'roster.import'
  | 'isms.control_update'
  | 'risk.update'
  | 'article.generate'
  | 'article.approve'
  | 'article.reject'
  | 'lia.dispatch'
  | 'ropa.edit'
  | 'ropa.edit_revert'
  | 'ropa.basis_decide'
  | 'incident.report'
  | 'incident.update'
  | 'objection.create'
  | 'objection.decide'
  | 'export.download'

export interface AuditEntry {
  at: string
  actor: string
  action: AuditAction
  target: string
  detail?: string
  ip?: string
}

/** ตัด octet สุดท้ายของ IPv4 หรือครึ่งหลังของ IPv6 ออก */
export function maskIp(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined
  const ip = raw.split(',')[0].trim()
  if (!ip) return undefined
  if (ip.includes('.')) {
    const p = ip.split('.')
    return p.length === 4 ? `${p[0]}.${p[1]}.${p[2]}.x` : undefined
  }
  if (ip.includes(':')) {
    return ip.split(':').slice(0, 4).join(':') + '::x'
  }
  return undefined
}

export async function audit(entry: Omit<AuditEntry, 'at'>): Promise<void> {
  const redis = getRedisClient()
  if (!redis) return
  const row: AuditEntry = { at: new Date().toISOString(), ...entry }
  try {
    await redis.lpush(KEY, JSON.stringify(row))
    await redis.ltrim(KEY, 0, MAX_ENTRIES - 1)
  } catch (e) {
    // การบันทึก audit ต้องไม่ทำให้การทำงานหลักล้มเหลว
    console.error('[audit]', (e as Error).message)
  }
}

export async function readAudit(limit = 300): Promise<AuditEntry[]> {
  const redis = getRedisClient()
  if (!redis) return []
  try {
    const raw = await redis.lrange(KEY, 0, Math.min(limit, MAX_ENTRIES) - 1)
    return raw
      .map(r => { try { return JSON.parse(r) as AuditEntry } catch { return null } })
      .filter((r): r is AuditEntry => r !== null)
  } catch (e) {
    console.error('[audit] read', (e as Error).message)
    return []
  }
}

export const ACTION_LABEL: Record<AuditAction, string> = {
  'auth.register':    'ลงทะเบียนผู้ใช้ใหม่',
  'user.role_change': 'เปลี่ยนสิทธิ์ผู้ใช้',
  'user.delete':      'ลบบัญชีผู้ใช้',
  'ropa.assess':      'ประเมินกิจกรรมจากเอกสาร',
  'lawbasis.review':  'ทบทวนฐานกฎหมาย',
  'lia.stage_change': 'เปลี่ยนสถานะ LIA',
  'lia.ai_assess':    'ประเมิน LIA ด้วย AI',
  'lia.dispatch':     'อนุมัติและแจ้งผล LIA รายแผนก',
  'ropa.edit':        'พนักงานแก้ไขทะเบียน RoPA',
  'ropa.edit_revert': 'DPO ย้อนกลับการแก้ไข RoPA',
  'ropa.basis_decide':'DPO ตัดสินฐานกฎหมายที่ระบบเสนอ',
  'incident.report':  'พนักงานแจ้งเหตุข้อมูลรั่วไหล',
  'incident.update':  'ปรับสถานะเหตุข้อมูลรั่วไหล',
  'objection.create': 'รับคำคัดค้าน ม.32',
  'objection.decide': 'ตัดสินคำคัดค้าน ม.32',
  'lia.approve':      'อนุมัติ LIA',
  'compliance.check': 'ตรวจการปฏิบัติตามกฎหมาย',
  'roster.import':    'นำเข้าทะเบียนพนักงาน',
  'isms.control_update': 'ปรับสถานะมาตรการ ISMS',
  'risk.update':      'ปรับทะเบียนความเสี่ยง',
  'article.generate': 'สร้างบทความอัตโนมัติ',
  'article.approve':  'อนุมัติบทความ',
  'article.reject':   'ไม่อนุมัติบทความ',
  'export.download':  'ส่งออกข้อมูล',
}
