import 'server-only'
import { getRedisClient } from './user-store'

/**
 * ทะเบียนการแจ้งผลการประเมิน LIA ไปยังแผนกเจ้าของกิจกรรม
 *
 * ระบบประเมินให้ได้ทั้งชุด แต่ผู้ที่ "แจ้ง" ต้องเป็น DPO เสมอ
 * เพราะ ม.41 กำหนดให้ DPO เป็นผู้ตรวจสอบและให้คำแนะนำแก่หน่วยงานภายใน
 * หากระบบส่งผลถึงแผนกโดยไม่มีผู้พิจารณา จะไม่มีผู้รับผิดชอบต่อคำแนะนำนั้น
 *
 * Key: lia:dispatch — hash { <dept>: DispatchRecord(JSON) }
 */

const KEY = 'lia:dispatch'

export const DISPATCH_STATUSES = ['pending', 'approved', 'acknowledged'] as const
export type DispatchStatus = typeof DISPATCH_STATUSES[number]

export const DISPATCH_LABEL: Record<DispatchStatus, string> = {
  pending:      'รอ DPO ตรวจและอนุมัติ',
  approved:     'DPO อนุมัติแล้ว พร้อมแจ้งแผนก',
  acknowledged: 'แผนกรับทราบแล้ว',
}

export interface DispatchRecord {
  dept: string
  status: DispatchStatus
  /** จำนวนกิจกรรมที่ครอบคลุมในการอนุมัติครั้งนี้ */
  itemCount: number
  note: string
  approvedBy: string
  approvedAt: string | null
  acknowledgedBy: string
  acknowledgedAt: string | null
}

export async function getDispatches(): Promise<Record<string, DispatchRecord>> {
  const redis = getRedisClient()
  if (!redis) return {}
  try {
    const raw = await redis.hgetall(KEY)
    const out: Record<string, DispatchRecord> = {}
    for (const [k, v] of Object.entries(raw ?? {})) {
      try { out[k] = JSON.parse(v as string) } catch { /* ข้ามรายการที่เสีย */ }
    }
    return out
  } catch (e) {
    console.error('[dispatch-store] get', (e as Error).message)
    return {}
  }
}

export async function setDispatch(
  dept: string,
  patch: Partial<Omit<DispatchRecord, 'dept'>>,
  by: string,
): Promise<DispatchRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const cur = (await getDispatches())[dept]
  const now = new Date().toISOString()
  const status = patch.status ?? cur?.status ?? 'pending'

  const rec: DispatchRecord = {
    dept,
    status,
    itemCount: patch.itemCount ?? cur?.itemCount ?? 0,
    note: patch.note ?? cur?.note ?? '',
    approvedBy: status === 'approved' ? by : (cur?.approvedBy ?? ''),
    approvedAt: status === 'approved' ? now : (cur?.approvedAt ?? null),
    acknowledgedBy: status === 'acknowledged' ? by : (cur?.acknowledgedBy ?? ''),
    acknowledgedAt: status === 'acknowledged' ? now : (cur?.acknowledgedAt ?? null),
  }
  await redis.hset(KEY, { [dept]: JSON.stringify(rec) })
  return rec
}
