import 'server-only'
import { getRedisClient } from './user-store'

/**
 * ทะเบียนความเสี่ยงตาม ISO/IEC 27005 ประกอบข้อ 6.1.2 และ 6.1.3 ของ ISO/IEC 27001:2022
 *
 * เกณฑ์ความเสี่ยง (risk criteria) ใช้ "Risk Matrix" ที่บริษัทกำหนด
 *   โอกาสเกิด (likelihood) และผลกระทบ (impact) ให้คะแนน 1 ถึง 4
 *   ระดับความเสี่ยง = โอกาสเกิด × ผลกระทบ
 *     H  7–16  ต้องมีแผนลดความเสี่ยงและประเมินซ้ำ หรือถ่ายโอนความเสี่ยง
 *     M  3–6   ยอมรับได้ แต่ต้องมีแผนควบคุมและจัดการเพิ่มเติม
 *     L  1–2   ยอมรับได้ภายใต้การควบคุมปกติ ไม่ต้องดำเนินการเพิ่ม
 *
 * Key: isms:risks — hash { <id>: RiskRecord(JSON) }
 */

const KEY = 'isms:risks'

export const TREATMENTS = ['modify', 'retain', 'avoid', 'share'] as const
export type Treatment = typeof TREATMENTS[number]

export const TREATMENT_LABEL: Record<Treatment, string> = {
  modify: 'ลดความเสี่ยง (Modify)',
  retain: 'ยอมรับความเสี่ยง (Retain)',
  avoid:  'หลีกเลี่ยง (Avoid)',
  share:  'ถ่ายโอน (Share)',
}

export type RiskLevel = 'L' | 'M' | 'H'

export const LEVEL_LABEL: Record<RiskLevel, string> = {
  L: 'ต่ำ (L)', M: 'ปานกลาง (M)', H: 'สูง (H)',
}
export const LEVEL_COLOR: Record<RiskLevel, string> = {
  L: '#166534', M: '#92400e', H: '#cc1e1e',
}
/** สิ่งที่ต้องทำในแต่ละระดับ ตามที่ระบุในเกณฑ์ของบริษัท */
export const LEVEL_ACTION: Record<RiskLevel, string> = {
  H: 'ต้องมีแผนลดความเสี่ยงและประเมินซ้ำ หรืออาจต้องถ่ายโอนความเสี่ยง เพื่อให้ลดลงสู่ระดับที่ยอมรับได้',
  M: 'ยอมรับความเสี่ยงได้ แต่ต้องมีแผนควบคุมความเสี่ยงและการจัดการเพิ่มเติม',
  L: 'ยอมรับได้ภายใต้การควบคุมปกติที่มีอยู่ในปัจจุบัน ไม่ต้องดำเนินการเพิ่มเติม',
}

/** เกณฑ์โอกาสของบริษัท อิงความถี่ที่คาดว่าจะเกิด */
export const LIKELIHOOD_LABEL: Record<number, string> = {
  1: 'เกิดขึ้นได้มากในระยะเวลา 2 ปีขึ้นไป',
  2: 'เกิดขึ้นได้ภายในระยะเวลา 1 ปี',
  3: 'เกิดขึ้นได้ทุกเดือน',
  4: 'เกิดขึ้นได้ทุกวันหรือทุกสัปดาห์',
}
export const IMPACT_LABEL: Record<number, string> = {
  1: 'น้อย', 2: 'ปานกลาง', 3: 'สูง', 4: 'สูงมาก',
}

export function levelOf(score: number): RiskLevel {
  if (score >= 7) return 'H'
  if (score >= 3) return 'M'
  return 'L'
}

export const STATUSES = ['open', 'in_progress', 'treated', 'accepted'] as const
export type RiskStatus = typeof STATUSES[number]

export const STATUS_LABEL: Record<RiskStatus, string> = {
  open: 'ยังไม่เริ่ม',
  in_progress: 'กำลังดำเนินการ',
  treated: 'จัดการแล้ว',
  accepted: 'ยอมรับความเสี่ยงคงเหลือ',
}

export interface RiskRecord {
  id: string
  likelihood: number
  impact: number
  treatment: Treatment
  plan: string
  residualLikelihood: number
  residualImpact: number
  owner: string
  dueDate: string
  status: RiskStatus
  /** เจ้าของความเสี่ยงอนุมัติความเสี่ยงคงเหลือแล้วหรือยัง — ข้อ 6.1.3 (ฉ) */
  acceptedBy: string
  acceptedAt: string | null
  by: string
  at: string
}

export async function getRisks(): Promise<Record<string, RiskRecord>> {
  const redis = getRedisClient()
  if (!redis) return {}
  try {
    const raw = await redis.hgetall(KEY)
    const out: Record<string, RiskRecord> = {}
    for (const [k, v] of Object.entries(raw ?? {})) {
      try { out[k] = JSON.parse(v as string) } catch { /* ข้ามรายการที่เสีย */ }
    }
    return out
  } catch (e) {
    console.error('[risk-store] get', (e as Error).message)
    return {}
  }
}

/** เกณฑ์บริษัทใช้สเกล 1 ถึง 4 ค่าที่อยู่นอกช่วงให้คงค่าเดิมไว้ */
const clamp = (n: number, d: number) => {
  const v = Math.round(Number(n))
  return Number.isFinite(v) && v >= 1 && v <= 4 ? v : d
}

export async function setRisk(
  id: string,
  patch: Partial<Omit<RiskRecord, 'id' | 'by' | 'at'>>,
  by: string,
  defaults: Pick<RiskRecord, 'likelihood' | 'impact' | 'treatment' | 'plan' | 'residualLikelihood' | 'residualImpact' | 'owner' | 'dueDate'>,
): Promise<RiskRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const cur = (await getRisks())[id]
  const base = cur ?? { ...defaults, status: 'open' as RiskStatus, acceptedBy: '', acceptedAt: null }

  const accepting = patch.status === 'accepted'
  const rec: RiskRecord = {
    id,
    likelihood: clamp(patch.likelihood ?? base.likelihood, base.likelihood),
    impact: clamp(patch.impact ?? base.impact, base.impact),
    treatment: patch.treatment ?? base.treatment,
    plan: patch.plan ?? base.plan,
    residualLikelihood: clamp(patch.residualLikelihood ?? base.residualLikelihood, base.residualLikelihood),
    residualImpact: clamp(patch.residualImpact ?? base.residualImpact, base.residualImpact),
    owner: patch.owner ?? base.owner,
    dueDate: patch.dueDate ?? base.dueDate,
    status: patch.status ?? base.status,
    acceptedBy: accepting ? by : (patch.status ? '' : base.acceptedBy),
    acceptedAt: accepting ? new Date().toISOString() : (patch.status ? null : base.acceptedAt),
    by,
    at: new Date().toISOString(),
  }
  await redis.hset(KEY, { [id]: JSON.stringify(rec) })
  return rec
}
