import 'server-only'
import { getRedisClient } from './user-store'

/**
 * ทะเบียนการแจ้งเหตุการรั่วไหลของข้อมูลส่วนบุคคล
 *
 * ม.37(4) กำหนดให้ผู้ควบคุมข้อมูลแจ้งเหตุละเมิดต่อสำนักงานภายใน 72 ชั่วโมง
 * นับแต่ทราบเหตุ ระบบจึงเก็บ "เวลาที่บริษัททราบเหตุ" ซึ่งคือเวลาที่พนักงานแจ้งเข้ามา
 * แล้วนับถอยหลังจากเวลานั้น มิใช่นับจากเวลาที่ DPO เปิดอ่าน
 *
 * Key: incidents — hash { <id>: IncidentRecord(JSON) }
 */

const KEY = 'incidents'

/** เวลาที่กฎหมายกำหนดให้แจ้งสำนักงาน นับแต่ทราบเหตุ */
export const NOTIFY_DEADLINE_HOURS = 72

export const INCIDENT_STATUSES = ['new', 'assessing', 'notified', 'no_risk', 'closed'] as const
export type IncidentStatus = typeof INCIDENT_STATUSES[number]

export const STATUS_LABEL: Record<IncidentStatus, string> = {
  new:       'แจ้งเข้ามาใหม่ ยังไม่ประเมิน',
  assessing: 'กำลังประเมินความเสี่ยง',
  notified:  'แจ้งสำนักงานแล้วตาม ม.37(4)',
  no_risk:   'ประเมินแล้วไม่มีความเสี่ยงต่อสิทธิ จึงไม่ต้องแจ้ง',
  closed:    'ปิดเรื่องและทบทวนมาตรการแล้ว',
}

export const CATEGORIES = [
  'เอกสารสูญหายหรือถูกนำออกนอกบริษัท',
  'ส่งข้อมูลผิดคนหรือผิดช่องทาง',
  'อุปกรณ์สูญหายหรือถูกขโมย',
  'บัญชีผู้ใช้ถูกเข้าถึงโดยผู้อื่น',
  'มัลแวร์หรือการเรียกค่าไถ่ข้อมูล',
  'บุคคลภายนอกเข้าถึงข้อมูลโดยไม่มีสิทธิ',
  'ผู้ให้บริการภายนอกทำข้อมูลรั่วไหล',
  'อื่น ๆ',
] as const

export interface IncidentRecord {
  id: string
  /** ค่าอ้างอิงของผู้แจ้งแบบย้อนกลับไม่ได้ ใช้กันการแจ้งซ้ำและติดตามเรื่องของตนเอง */
  reporterHash: string
  reporterDept: string
  category: string
  description: string
  /** เวลาที่ผู้แจ้งระบุว่าพบเหตุ ตามที่กรอก */
  discoveredAt: string
  affectedScope: string
  /** เวลาที่บริษัททราบเหตุ ใช้เป็นจุดตั้งต้นนับ 72 ชั่วโมงตาม ม.37(4) */
  reportedAt: string
  status: IncidentStatus
  riskLevel: '' | 'low' | 'high'
  dpoNote: string
  decidedBy: string
  decidedAt: string | null
}

/** ชั่วโมงที่เหลือก่อนครบกำหนดแจ้งสำนักงาน ค่าติดลบคือเลยกำหนดแล้ว */
export function hoursLeft(reportedAt: string): number {
  const due = new Date(reportedAt).getTime() + NOTIFY_DEADLINE_HOURS * 3600_000
  return Math.round((due - Date.now()) / 3600_000)
}

export async function getIncidents(): Promise<Record<string, IncidentRecord>> {
  const redis = getRedisClient()
  if (!redis) return {}
  try {
    const raw = await redis.hgetall(KEY)
    const out: Record<string, IncidentRecord> = {}
    for (const [k, v] of Object.entries(raw ?? {})) {
      try { out[k] = JSON.parse(v as string) } catch { /* ข้ามรายการที่เสีย */ }
    }
    return out
  } catch (e) {
    console.error('[incident-store] get', (e as Error).message)
    return {}
  }
}

export async function createIncident(
  input: Pick<IncidentRecord, 'reporterHash' | 'reporterDept' | 'category' | 'description' | 'discoveredAt' | 'affectedScope'>,
): Promise<IncidentRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null

  const now = new Date().toISOString()
  const id = `INC-${now.slice(0, 10).replace(/-/g, '')}-${input.reporterHash.slice(0, 5).toUpperCase()}`
  const rec: IncidentRecord = {
    id,
    ...input,
    reportedAt: now,
    status: 'new',
    riskLevel: '',
    dpoNote: '',
    decidedBy: '',
    decidedAt: null,
  }
  await redis.hset(KEY, { [id]: JSON.stringify(rec) })
  return rec
}

export async function updateIncident(
  id: string,
  patch: Partial<Pick<IncidentRecord, 'status' | 'riskLevel' | 'dpoNote'>>,
  by: string,
): Promise<IncidentRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const cur = (await getIncidents())[id]
  if (!cur) return null

  const rec: IncidentRecord = {
    ...cur,
    status: patch.status ?? cur.status,
    riskLevel: patch.riskLevel ?? cur.riskLevel,
    dpoNote: patch.dpoNote ?? cur.dpoNote,
    decidedBy: by,
    decidedAt: new Date().toISOString(),
  }
  await redis.hset(KEY, { [id]: JSON.stringify(rec) })
  return rec
}
