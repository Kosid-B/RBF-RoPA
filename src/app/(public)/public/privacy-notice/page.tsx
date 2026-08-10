import { ROPA_DB } from '@/lib/ropa-db'
import type { RopaActivity } from '@/lib/ropa-db'
import PublicPrivacyNoticeClient from './PublicPrivacyNoticeClient'
import type { AllNoticeData, NoticeData, PurposeGroup } from './PublicPrivacyNoticeClient'

const SUBJECT_KEYWORDS: Record<string, string[]> = {
  employee:     ['พนักงาน', 'แรงงานต่างด้าว'],
  customer:     ['ลูกค้า'],
  supplier:     ['คู่ค้า', 'หน่วยงานภายนอก'],
  applicant:    ['ผู้สมัครงาน'],
  shareholder:  ['กรรมการบริษัท', 'ผู้ถือหุ้น', 'ผู้บริหาร', 'เลขานุการ'],
  visitor:      ['บุคคลภายนอก', 'บุคคลทั่วไป', 'ผู้มีส่วนได้เสีย', 'ผู้ตรวจสอบ'],
}

function matchesSubject(subject: string, keywords: string[]): boolean {
  return keywords.some(kw => subject.includes(kw))
}

/** ตัดคำนำ "เพื่อ..." ออกให้อ่านง่าย และรวมวัตถุประสงค์ที่เขียนต่างกันเล็กน้อยเข้าด้วยกัน */
function normalisePurpose(raw: string): string {
  return raw
    .split(';')[0]                              // เอาเฉพาะวัตถุประสงค์แรก ไม่ตัดที่ "/" เพราะเป็นส่วนหนึ่งของข้อความ
    .replace(/^เพื่อ(ใช้)?(สำหรับ|ใน)?(การ)?\s*/u, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const splitList = (s: string) =>
  (s || '').split(/[,/\n]/).map(x => x.trim()).filter(Boolean)

/**
 * จับกลุ่มกิจกรรมตามวัตถุประสงค์ แล้วผูกประเภทข้อมูล ฐานกฎหมาย ระยะเวลา
 * และผู้รับข้อมูลเข้ากับวัตถุประสงค์นั้นโดยตรง
 * ตาม ม.23 เจ้าของข้อมูลต้องทราบว่าข้อมูลชนิดใดถูกใช้เพื่อวัตถุประสงค์ใด
 * การแสดงเป็นรายการแยกกันไม่เพียงพอตามกฎหมาย
 */
function derivePurposeGroups(activities: RopaActivity[]): PurposeGroup[] {
  const map = new Map<string, {
    dataTypes: Set<string>; lawSections: Set<string>
    retentions: Set<string>; recipients: Set<string>
    depts: Set<string>; count: number; sensitive: boolean
    sensitiveTypes: Set<string>
  }>()

  for (const a of activities) {
    const key = normalisePurpose(a.purpose)
    if (!key) continue
    if (!map.has(key)) {
      map.set(key, {
        dataTypes: new Set(), lawSections: new Set(), retentions: new Set(),
        recipients: new Set(), depts: new Set(), count: 0,
        sensitive: false, sensitiveTypes: new Set(),
      })
    }
    const g = map.get(key)!
    splitList(a.dataTypes).forEach(t => g.dataTypes.add(t))
    if (a.lawSection) g.lawSections.add(a.lawSection)
    if (a.retention) g.retentions.add(a.retention.replace(/\s+/g, ' ').trim())
    splitList(a.recipients).forEach(r => g.recipients.add(r))
    if (a.dept) g.depts.add(a.dept)
    g.count++
    if (a.sensitive) {
      g.sensitive = true
      splitList(a.sensitiveType ?? '').forEach(t => g.sensitiveTypes.add(t))
    }
  }

  return [...map.entries()]
    .map(([purpose, g]) => ({
      purpose,
      count: g.count,
      depts: [...g.depts].sort((a, b) => a.localeCompare(b, 'th')),
      dataTypes: [...g.dataTypes].slice(0, 14),
      dataTypesMore: Math.max(0, g.dataTypes.size - 14),
      lawSections: [...g.lawSections].sort(),
      retentions: [...g.retentions].slice(0, 3),
      recipients: [...g.recipients].slice(0, 6),
      recipientsMore: Math.max(0, g.recipients.size - 6),
      sensitive: g.sensitive,
      sensitiveTypes: [...g.sensitiveTypes].slice(0, 4),
    }))
    .sort((a, b) => b.count - a.count)
}

function deriveNoticeData(keywords: string[]): NoticeData {
  const allActivities: RopaActivity[] = []
  for (const d of ROPA_DB.departments) {
    allActivities.push(...d.activities.filter(a => a.dataSubject && matchesSubject(a.dataSubject, keywords)))
  }

  const dataTypeSet = new Set<string>()
  const recipientSet = new Set<string>()
  const retentionSet = new Set<string>()
  const purposeSet = new Set<string>()
  const lawBasisSet = new Set<string>()
  const deptSet = new Set<string>()
  let sensitiveCount = 0

  for (const a of allActivities) {
    a.dataTypes.split(/[,/\n]/).map(t => t.trim()).filter(Boolean).forEach(t => dataTypeSet.add(t))
    if (a.recipients) recipientSet.add(a.recipients.split(/[,/\n]/)[0].trim())
    if (a.retention) retentionSet.add(a.retention.trim())
    if (a.purpose) purposeSet.add(a.purpose.split(/[.。]/)[0].trim())
    if (a.lawSection) lawBasisSet.add(a.lawSection)
    if (a.dept) deptSet.add(a.dept)
    if (a.sensitive) sensitiveCount++
  }

  return {
    total: allActivities.length,
    depts: deptSet.size,
    sensitiveCount,
    dataTypes: [...dataTypeSet].slice(0, 24),
    recipients: [...recipientSet].filter(Boolean).slice(0, 10),
    retentions: [...new Set([...retentionSet].map(r => r.replace(/\s+/g, ' ')))].filter(Boolean).slice(0, 8),
    purposes: [...purposeSet].filter(Boolean).slice(0, 10),
    lawBases: [...lawBasisSet],
    purposeGroups: derivePurposeGroups(allActivities),
  }
}

export default async function PublicPrivacyNoticePage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>
}) {
  const { subject } = await searchParams
  const allData: AllNoticeData = Object.fromEntries(
    Object.entries(SUBJECT_KEYWORDS).map(([id, keywords]) => [id, deriveNoticeData(keywords)])
  )
  const initialSubject = subject && subject in SUBJECT_KEYWORDS ? subject : 'employee'
  return <PublicPrivacyNoticeClient allData={allData} initialSubject={initialSubject} />
}
