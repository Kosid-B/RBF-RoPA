import 'server-only'
import { getRedisClient } from './user-store'

/**
 * ทะเบียนการประเมินประโยชน์โดยชอบด้วยกฎหมาย (LIA) ตาม ม.24(5)
 * Key: lia:records — hash { [activityId]: LiaRecord(JSON) }
 *
 * วงจรการทำงานแบบ Kanban ห้าสถานะ ตามลำดับการทดสอบสามขั้นของ LIA
 *   backlog    รอเริ่มดำเนินการ
 *   mapping    ทดสอบวัตถุประสงค์และความจำเป็น (Purpose & Necessity Test)
 *   safeguard  ออกแบบและติดตั้งมาตรการคุ้มครอง (Balancing Test)
 *   review     DPO ตรวจเอกสารและมาตรการ
 *   active     อนุมัติแล้ว ใช้ฐาน ม.24(5) ได้
 */

export const LIA_STAGES = ['backlog', 'mapping', 'safeguard', 'review', 'active'] as const
export type LiaStage = typeof LIA_STAGES[number]

export const STAGE_LABEL: Record<LiaStage, string> = {
  backlog:   'รอดำเนินการ',
  mapping:   'ทดสอบวัตถุประสงค์และความจำเป็น',
  safeguard: 'ติดตั้งมาตรการคุ้มครอง',
  review:    'DPO ตรวจสอบ',
  active:    'อนุมัติแล้ว',
}

export const STAGE_HINT: Record<LiaStage, string> = {
  backlog:   'ยังไม่เริ่มประเมิน กิจกรรมนี้ใช้ฐาน ม.24(5) โดยยังไม่มีเอกสารรองรับ',
  mapping:   'ระบุประโยชน์ที่อ้าง ผู้ได้ประโยชน์ และพิสูจน์ว่าไม่มีวิธีอื่นที่กระทบน้อยกว่า',
  safeguard: 'กำหนดมาตรการลดผลกระทบ เช่น จำกัดสิทธิเข้าถึง เข้ารหัส แจ้งเจ้าของข้อมูล ช่องทางคัดค้าน ม.32',
  review:    'DPO ตรวจความครบถ้วนของการทดสอบสามขั้นและมาตรการที่ติดตั้งจริง',
  active:    'ผ่านการอนุมัติ ต้องทบทวนใหม่ทุกปีหรือเมื่อกิจกรรมเปลี่ยนแปลงอย่างมีนัยสำคัญ',
}

/**
 * ผลการประเมินของ AI Agent — ข้อเสนอ มิใช่คำวินิจฉัย
 * เก็บแยกจากช่องที่ DPO กรอกเอง เพื่อให้ตรวจสอบย้อนหลังได้ว่าอะไรมาจากระบบ อะไรมาจากคน
 */
export interface LiaAssessment {
  /** วัตถุประสงค์ที่ผู้ใช้กำหนด ซึ่งใช้เป็นตัวตั้งของการพิจารณาฐาน */
  statedPurpose: string
  purposeAlignment: 'aligned' | 'partial' | 'mismatch'
  purposeFinding: string
  recommendedBasis: string
  basisReason: string
  /** ชื่อกฎหมายที่บังคับ ใช้เมื่อฐานคือ ม.24(6) และต้องมาจากคลังกฎหมายของบริษัท */
  lawCitation?: string
  currentBasis: string
  liaRequired: boolean
  sensitiveFlag: boolean
  /** หมวดประโยชน์ที่อ้าง ตามแนวคำวินิจฉัยที่ยอมรับ */
  purposeCategory: string
  purposeTest: string
  /** วิธีที่กระทบน้อยกว่าซึ่งพิจารณาแล้ว — หัวใจของการทดสอบความจำเป็น */
  lessIntrusiveOption: string
  necessityTest: string
  balancingTest: string
  balancingOutcome: 'pass' | 'conditional' | 'fail'
  /** เข้าข่ายรูปแบบที่ใช้ฐาน ม.24(5) ไม่ได้ตั้งแต่ต้น */
  prohibitedPattern?: boolean
  safeguards: string[]
  objectionChannel: string
  dataMinimisation: string
  warnings: string[]
  summary: string
  by: string
  at: string
  model: string
}

export interface LiaRecord {
  id: string
  stage: LiaStage
  /** มาตรการคุ้มครองที่ติดตั้งจริง — ใช้ประกอบ Balancing Test */
  safeguards: string[]
  /** ช่องทางที่เจ้าของข้อมูลใช้สิทธิคัดค้านตาม ม.32 */
  objectionChannel: string
  note: string
  by: string
  at: string
  /** กำหนดทบทวนครั้งถัดไป — LIA ต้องทบทวนตามสถานะเทคโนโลยีที่เปลี่ยนไป */
  reviewDue: string
  /** ผลการประเมินล่าสุดของ AI Agent ถ้ามี */
  assessment?: LiaAssessment
}

const KEY = 'lia:records'

export async function getLiaRecords(): Promise<Record<string, LiaRecord>> {
  const redis = getRedisClient()
  if (!redis) return {}
  try {
    const raw = await redis.hgetall(KEY)
    const out: Record<string, LiaRecord> = {}
    for (const [k, v] of Object.entries(raw ?? {})) {
      try { out[k] = JSON.parse(v as string) } catch { /* ข้ามรายการที่เสีย */ }
    }
    return out
  } catch (e) {
    console.error('[lia-store] get', (e as Error).message)
    return {}
  }
}

export async function setLiaRecord(
  id: string,
  patch: Partial<Omit<LiaRecord, 'id' | 'by' | 'at'>>,
  by: string,
): Promise<LiaRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null

  const existing = (await getLiaRecords())[id]
  const record: LiaRecord = {
    id,
    stage: patch.stage ?? existing?.stage ?? 'backlog',
    safeguards: patch.safeguards ?? existing?.safeguards ?? [],
    objectionChannel: patch.objectionChannel ?? existing?.objectionChannel ?? '',
    note: patch.note ?? existing?.note ?? '',
    reviewDue: patch.reviewDue ?? existing?.reviewDue ?? '',
    assessment: patch.assessment ?? existing?.assessment,
    by,
    at: new Date().toISOString(),
  }
  await redis.hset(KEY, { [id]: JSON.stringify(record) })
  return record
}

/**
 * บันทึกผลการประเมินของ AI โดยไม่แตะสถานะและช่องที่ DPO กรอกไว้
 * การประเมินใหม่ต้องไม่ผลักกิจกรรมข้ามขั้นตอนเอง เพราะการอนุมัติเป็นอำนาจของ DPO ตาม ม.41
 */
export async function setLiaAssessment(id: string, assessment: LiaAssessment): Promise<LiaRecord | null> {
  const redis = getRedisClient()
  if (!redis) return null
  const existing = (await getLiaRecords())[id]
  const record: LiaRecord = {
    id,
    stage: existing?.stage ?? 'backlog',
    safeguards: existing?.safeguards ?? [],
    objectionChannel: existing?.objectionChannel ?? '',
    note: existing?.note ?? '',
    reviewDue: existing?.reviewDue ?? '',
    assessment,
    by: existing?.by ?? assessment.by,
    at: existing?.at ?? assessment.at,
  }
  await redis.hset(KEY, { [id]: JSON.stringify(record) })
  return record
}
