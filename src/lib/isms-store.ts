import 'server-only'
import { getRedisClient } from './user-store'

/**
 * ทะเบียนมาตรการควบคุมและเอกสารแสดงการบังคับใช้ (Statement of Applicability)
 * ตาม ISO/IEC 27001:2022 ข้อ 6.1.3 (ง)
 *
 * แม็ปกับประกาศ คคส. เรื่องมาตรการรักษาความมั่นคงปลอดภัยฯ พ.ศ. 2565
 * ซึ่งออกตาม ม.37(1) พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
 *
 * Key: isms:soa — hash { <code>: ControlRecord(JSON) }
 */

const KEY = 'isms:soa'

export const STATUSES = ['implemented', 'partial', 'gap', 'na', 'unset'] as const
export type ControlStatus = typeof STATUSES[number]

export const STATUS_LABEL: Record<ControlStatus, string> = {
  implemented: 'นำมาใช้แล้ว',
  partial:     'นำมาใช้บางส่วน',
  gap:         'ยังไม่ได้ดำเนินการ',
  na:          'ไม่นำมาใช้',
  unset:       'ยังไม่ประเมิน',
}

export const STATUS_COLOR: Record<ControlStatus, string> = {
  implemented: '#166534',
  partial:     '#92400e',
  gap:         '#cc1e1e',
  na:          '#5a5a5a',
  unset:       '#a0a0a0',
}

/**
 * คะแนนความครบถ้วน — ไม่นำมาใช้จะไม่ถูกนับในตัวหาร
 * เพราะการไม่นำมาใช้โดยมีเหตุผลรองรับ ไม่ถือเป็นช่องว่างตามข้อ 6.1.3
 */
export const STATUS_SCORE: Record<ControlStatus, number | null> = {
  implemented: 1, partial: 0.5, gap: 0, unset: 0, na: null,
}

export interface ControlRecord {
  code: string
  status: ControlStatus
  /** เหตุผลการเลือกหรือไม่เลือกใช้ — ข้อ 6.1.3 บังคับให้ระบุ */
  justification: string
  /** หลักฐานที่ตรวจประเมินได้ */
  evidence: string
  owner: string
  dueDate: string
  by: string
  at: string
}

export async function getSoa(): Promise<Record<string, ControlRecord>> {
  const redis = getRedisClient()
  if (!redis) return {}
  try {
    const raw = await redis.hgetall(KEY)
    const out: Record<string, ControlRecord> = {}
    for (const [k, v] of Object.entries(raw ?? {})) {
      try { out[k] = JSON.parse(v as string) } catch { /* ข้ามรายการที่เสีย */ }
    }
    return out
  } catch (e) {
    console.error('[isms-store] get', (e as Error).message)
    return {}
  }
}

export async function setControl(
  code: string,
  patch: Partial<Omit<ControlRecord, 'code' | 'by' | 'at'>>,
  by: string,
): Promise<ControlRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const cur = (await getSoa())[code]
  const rec: ControlRecord = {
    code,
    status: patch.status ?? cur?.status ?? 'unset',
    justification: patch.justification ?? cur?.justification ?? '',
    evidence: patch.evidence ?? cur?.evidence ?? '',
    owner: patch.owner ?? cur?.owner ?? '',
    dueDate: patch.dueDate ?? cur?.dueDate ?? '',
    by,
    at: new Date().toISOString(),
  }
  await redis.hset(KEY, { [code]: JSON.stringify(rec) })
  return rec
}
