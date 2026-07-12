/**
 * PDPA Manager — Central Validation Library
 * ฝังไว้ใน API routes ทุกจุดเพื่อป้องกันข้อมูลผิดพลาด
 */

import type { RopaActivity } from './ropa-db'

// ─── Types ───────────────────────────────────────────────────────────────────

export type ValidationSeverity = 'error' | 'warning' | 'info'

export interface ValidationIssue {
  field: string
  message: string
  severity: ValidationSeverity
  value?: unknown
}

export interface ValidationResult {
  valid: boolean       // ไม่มี error (warning ยังถือว่า valid)
  issues: ValidationIssue[]
  score: number        // 0–100 คะแนนความครบถ้วน
  summary: string
}

// ─── 1. RoPA Activity Validation ─────────────────────────────────────────────

const ROPA_REQUIRED: (keyof RopaActivity)[] = [
  'dept', 'activity', 'purpose', 'dataSubject',
  'dataTypes', 'recipients', 'retention', 'lawfulBasis',
]

const ROPA_RECOMMENDED: (keyof RopaActivity)[] = [
  'securityMeasures', 'storageLocation', 'dataSource',
]

const VALID_LAWFUL_BASIS_PATTERNS = [
  /\(1\)/, /\(2\)/, /\(3\)/, /\(4\)/, /\(5\)/, /\(6\)/,
  /consent/i, /ยินยอม/, /สัญญา/, /กฎหมาย/, /ประโยชน์โดยชอบ/,
  /ม\.24/, /ม\.26/, /ม\.19/,
]

export function validateRopaActivity(activity: Partial<RopaActivity>): ValidationResult {
  const issues: ValidationIssue[] = []

  // Required fields
  for (const field of ROPA_REQUIRED) {
    if (!activity[field]) {
      issues.push({
        field,
        message: `ฟิลด์ "${field}" จำเป็นต้องกรอก`,
        severity: 'error',
      })
    }
  }

  // Recommended fields
  for (const field of ROPA_RECOMMENDED) {
    if (!activity[field]) {
      issues.push({
        field,
        message: `ควรระบุ "${field}" เพื่อความสมบูรณ์ของ RoPA`,
        severity: 'warning',
      })
    }
  }

  // Retention format: ควรมีตัวเลขและหน่วยเวลา
  if (activity.retention && !/\d/.test(activity.retention)) {
    issues.push({
      field: 'retention',
      message: 'ระยะเวลาเก็บข้อมูลควรระบุตัวเลข เช่น "5 ปี" หรือ "1 ปีหลังสิ้นสุดสัญญา"',
      severity: 'warning',
      value: activity.retention,
    })
  }

  // Sensitive data: ถ้า sensitive=true ต้องมี sensitiveData
  if (activity.sensitive && !activity.sensitiveData) {
    issues.push({
      field: 'sensitiveData',
      message: 'กิจกรรมที่ sensitive=true ต้องระบุประเภทข้อมูลอ่อนไหวใน sensitiveData',
      severity: 'error',
    })
  }

  // Lawful basis: ต้องมี pattern ที่รู้จัก
  if (activity.lawfulBasis) {
    const recognized = VALID_LAWFUL_BASIS_PATTERNS.some(p => p.test(activity.lawfulBasis!))
    if (!recognized) {
      issues.push({
        field: 'lawfulBasis',
        message: 'ฐานกฎหมายอาจไม่ถูกต้อง — ควรอ้างอิง ม.24(1)-(6), ม.26 หรือ ม.19',
        severity: 'warning',
        value: activity.lawfulBasis,
      })
    }
  }

  const totalFields = ROPA_REQUIRED.length + ROPA_RECOMMENDED.length
  const errors = issues.filter(i => i.severity === 'error').length
  const warnings = issues.filter(i => i.severity === 'warning').length
  const filledRequired = ROPA_REQUIRED.filter(f => !!activity[f]).length
  const filledRecommended = ROPA_RECOMMENDED.filter(f => !!activity[f]).length
  const score = Math.round(
    ((filledRequired / ROPA_REQUIRED.length) * 70) +
    ((filledRecommended / ROPA_RECOMMENDED.length) * 30)
  )

  return {
    valid: errors === 0,
    issues,
    score,
    summary: errors > 0
      ? `พบข้อผิดพลาด ${errors} รายการ, คำเตือน ${warnings} รายการ`
      : warnings > 0
        ? `ผ่าน — แต่มีคำเตือน ${warnings} รายการที่ควรปรับปรุง`
        : 'ข้อมูลครบถ้วนสมบูรณ์',
  }
}

// ─── 2. Rights Request Validation ────────────────────────────────────────────

export interface RightsRequestInput {
  requestType: string
  requesterName: string
  requesterContact?: string
  idType?: string
  requestDetail?: string
  requestDate?: string
}

const VALID_REQUEST_TYPES = ['access', 'correct', 'delete', 'object', 'restrict', 'port']

export function validateRightsRequest(input: Partial<RightsRequestInput>): ValidationResult {
  const issues: ValidationIssue[] = []

  if (!input.requestType) {
    issues.push({ field: 'requestType', message: 'ต้องระบุประเภทสิทธิ', severity: 'error' })
  } else if (!VALID_REQUEST_TYPES.includes(input.requestType)) {
    issues.push({
      field: 'requestType',
      message: `ประเภทสิทธิ "${input.requestType}" ไม่ถูกต้อง ต้องเป็น: ${VALID_REQUEST_TYPES.join(', ')}`,
      severity: 'error',
      value: input.requestType,
    })
  }

  if (!input.requesterName?.trim()) {
    issues.push({ field: 'requesterName', message: 'ต้องระบุชื่อผู้ร้อง', severity: 'error' })
  } else if (input.requesterName.trim().length < 3) {
    issues.push({
      field: 'requesterName',
      message: 'ชื่อผู้ร้องสั้นเกินไป',
      severity: 'warning',
      value: input.requesterName,
    })
  }

  if (!input.requesterContact) {
    issues.push({
      field: 'requesterContact',
      message: 'ควรระบุช่องทางติดต่อเพื่อส่งผลการดำเนินการ',
      severity: 'warning',
    })
  } else {
    const emailOk = /\S+@\S+\.\S+/.test(input.requesterContact)
    const phoneOk = /^0\d{8,9}$/.test(input.requesterContact.replace(/[-\s]/g, ''))
    if (!emailOk && !phoneOk) {
      issues.push({
        field: 'requesterContact',
        message: 'รูปแบบอีเมลหรือเบอร์โทรไม่ถูกต้อง',
        severity: 'warning',
        value: input.requesterContact,
      })
    }
  }

  if (!input.idType) {
    issues.push({ field: 'idType', message: 'ควรระบุเอกสารยืนยันตัวตน', severity: 'warning' })
  }

  // Deadline validation: คำนวณให้ถูกต้องเสมอ +30 วันจากวันรับคำร้อง
  const baseDate = input.requestDate ? new Date(input.requestDate) : new Date()
  if (isNaN(baseDate.getTime())) {
    issues.push({
      field: 'requestDate',
      message: 'วันที่รับคำร้องรูปแบบไม่ถูกต้อง',
      severity: 'error',
      value: input.requestDate,
    })
  }

  const errors = issues.filter(i => i.severity === 'error').length
  const warnings = issues.filter(i => i.severity === 'warning').length
  const filled = ['requestType', 'requesterName', 'requesterContact', 'idType', 'requestDetail'].filter(
    k => !!(input as Record<string, unknown>)[k]
  ).length
  const score = Math.round((filled / 5) * 100)

  return {
    valid: errors === 0,
    issues,
    score,
    summary: errors > 0 ? `ข้อมูลคำร้องไม่ครบ — พบ ${errors} ข้อผิดพลาด` : `พร้อมส่ง AI (${warnings} คำเตือน)`,
  }
}

/** คำนวณ deadline 30 วัน — ตามมาตรา 30 วรรค 3 */
export function calcRightsDeadline(requestDate: string | Date): { deadline: string; daysLeft: number; overdue: boolean } {
  const base = typeof requestDate === 'string' ? new Date(requestDate) : requestDate
  const deadline = new Date(base)
  deadline.setDate(deadline.getDate() + 30)
  const now = new Date()
  const daysLeft = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  return {
    deadline: deadline.toISOString().split('T')[0],
    daysLeft,
    overdue: daysLeft < 0,
  }
}

// ─── 3. Privacy Notice Validation (ม.23) ─────────────────────────────────────

export interface PrivacyNoticeInput {
  dept?: string
  activities?: string
  dataTypes?: string
  lawfulBasis?: string
}

export interface PrivacyNoticeOutput {
  title?: string
  data_controller?: {
    name?: string
    contact?: string
    dpo_name?: string
    dpo_contact?: string
    address?: string
  }
  section_1_purpose?: string
  section_2_obligation?: string
  section_3_data_retention?: string
  section_4_recipients?: string
  section_5_rights?: string
  section_6_security?: string
  effective_date?: string
  version?: string
}

const NOTICE_SECTIONS: (keyof PrivacyNoticeOutput)[] = [
  'title', 'section_1_purpose', 'section_2_obligation',
  'section_3_data_retention', 'section_4_recipients',
  'section_5_rights', 'section_6_security',
  'effective_date', 'version',
]

const SECTION_LABELS: Record<string, string> = {
  title: 'ชื่อเอกสาร',
  section_1_purpose: 'ม.23(1) วัตถุประสงค์และฐานกฎหมาย',
  section_2_obligation: 'ม.23(2) ข้อบังคับและผลกระทบ',
  section_3_data_retention: 'ม.23(3) ประเภทข้อมูลและระยะเวลา',
  section_4_recipients: 'ม.23(4) ผู้รับข้อมูล',
  section_5_rights: 'ม.30–36 สิทธิเจ้าของข้อมูล',
  section_6_security: 'ม.37 มาตรการรักษาความปลอดภัย',
  effective_date: 'วันที่มีผล',
  version: 'เวอร์ชัน',
}

const DC_REQUIRED: (keyof NonNullable<PrivacyNoticeOutput['data_controller']>)[] = [
  'name', 'contact', 'dpo_name', 'dpo_contact',
]

export function validatePrivacyNoticeInput(input: Partial<PrivacyNoticeInput>): ValidationResult {
  const issues: ValidationIssue[] = []

  if (!input.dept?.trim()) {
    issues.push({ field: 'dept', message: 'ต้องระบุแผนก', severity: 'error' })
  }
  if (!input.dataTypes?.trim()) {
    issues.push({ field: 'dataTypes', message: 'ควรระบุประเภทข้อมูล เพื่อให้ AI สร้างได้ถูกต้อง', severity: 'warning' })
  }
  if (!input.lawfulBasis?.trim()) {
    issues.push({ field: 'lawfulBasis', message: 'ควรระบุฐานกฎหมาย เพื่อให้ Privacy Notice อ้างมาตราได้ถูกต้อง', severity: 'warning' })
  }

  const filled = ['dept', 'activities', 'dataTypes', 'lawfulBasis'].filter(
    k => !!(input as Record<string, unknown>)[k]
  ).length
  const errors = issues.filter(i => i.severity === 'error').length
  return {
    valid: errors === 0,
    issues,
    score: Math.round((filled / 4) * 100),
    summary: errors > 0 ? 'ข้อมูล input ไม่ครบ' : 'พร้อมส่ง AI สร้าง Privacy Notice',
  }
}

export function validatePrivacyNoticeOutput(notice: Partial<PrivacyNoticeOutput>): ValidationResult {
  const issues: ValidationIssue[] = []

  // ตรวจ sections ตาม ม.23
  for (const key of NOTICE_SECTIONS) {
    const val = notice[key]
    if (!val) {
      issues.push({
        field: key,
        message: `ขาด ${SECTION_LABELS[key] ?? key}`,
        severity: 'error',
      })
    } else if (typeof val === 'string' && val.trim().length < 20) {
      issues.push({
        field: key,
        message: `${SECTION_LABELS[key] ?? key} สั้นเกินไป (${val.trim().length} ตัวอักษร)`,
        severity: 'warning',
        value: val,
      })
    }
  }

  // ตรวจ data_controller
  if (!notice.data_controller) {
    issues.push({ field: 'data_controller', message: 'ขาดข้อมูลผู้ควบคุมข้อมูล (ม.23)', severity: 'error' })
  } else {
    for (const key of DC_REQUIRED) {
      if (!notice.data_controller[key]) {
        issues.push({
          field: `data_controller.${key}`,
          message: `ขาด ${key} ใน data_controller`,
          severity: 'error',
        })
      }
    }
  }

  const totalFields = NOTICE_SECTIONS.length + DC_REQUIRED.length + 1
  const errors = issues.filter(i => i.severity === 'error').length
  const warnings = issues.filter(i => i.severity === 'warning').length
  const filledCount = totalFields - errors - warnings
  const score = Math.round(Math.max(0, (filledCount / totalFields)) * 100)

  return {
    valid: errors === 0,
    issues,
    score,
    summary: errors > 0
      ? `Privacy Notice ไม่ครบตาม ม.23 — ${errors} ส่วนที่ขาด`
      : `ครบถ้วนตาม ม.23 (${warnings} คำเตือน)`,
  }
}

// ─── 4. Compliance Score (ม.41) ───────────────────────────────────────────────

export interface DeptComplianceScore {
  dept: string
  totalActivities: number
  ropaScore: number          // ความครบถ้วน RoPA 0–100
  lawfulBasisCoverage: number // % กิจกรรมที่มีฐานกฎหมาย
  retentionCoverage: number  // % กิจกรรมที่มีระยะเก็บรักษา
  securityCoverage: number   // % กิจกรรมที่มีมาตรการความปลอดภัย
  sensitiveHandled: boolean  // ข้อมูลอ่อนไหวมี sensitiveData ครบ
  overallScore: number       // คะแนนรวม 0–100
  grade: 'A' | 'B' | 'C' | 'D' | 'F'
  issues: string[]
}

export function scoreDeptCompliance(dept: { dept: string; activities: RopaActivity[] }): DeptComplianceScore {
  const acts = dept.activities
  const total = acts.length
  if (total === 0) {
    return {
      dept: dept.dept, totalActivities: 0, ropaScore: 0,
      lawfulBasisCoverage: 0, retentionCoverage: 0, securityCoverage: 0,
      sensitiveHandled: true, overallScore: 0, grade: 'F', issues: ['ไม่มีกิจกรรม RoPA'],
    }
  }

  const withBasis = acts.filter(a => !!a.lawfulBasis).length
  const withRetention = acts.filter(a => !!a.retention).length
  const withSecurity = acts.filter(a => !!a.securityMeasures).length
  const sensitiveOk = acts.filter(a => a.sensitive).every(a => !!a.sensitiveData)

  const lawfulBasisCoverage = Math.round((withBasis / total) * 100)
  const retentionCoverage = Math.round((withRetention / total) * 100)
  const securityCoverage = Math.round((withSecurity / total) * 100)

  // คะแนนรวม: basis 40% + retention 30% + security 20% + sensitive 10%
  const overallScore = Math.round(
    (lawfulBasisCoverage * 0.40) +
    (retentionCoverage * 0.30) +
    (securityCoverage * 0.20) +
    (sensitiveOk ? 10 : 0)
  )

  const grade: DeptComplianceScore['grade'] =
    overallScore >= 90 ? 'A' :
    overallScore >= 75 ? 'B' :
    overallScore >= 60 ? 'C' :
    overallScore >= 45 ? 'D' : 'F'

  const ropaScore = Math.round(
    acts.reduce((sum, a) => sum + validateRopaActivity(a).score, 0) / total
  )

  const issues: string[] = []
  if (lawfulBasisCoverage < 100) issues.push(`ฐานกฎหมายครบ ${lawfulBasisCoverage}% (${total - withBasis} กิจกรรมขาด)`)
  if (retentionCoverage < 100) issues.push(`ระยะเก็บรักษาครบ ${retentionCoverage}% (${total - withRetention} กิจกรรมขาด)`)
  if (securityCoverage < 80) issues.push(`มาตรการรักษาความปลอดภัยครบ ${securityCoverage}%`)
  if (!sensitiveOk) issues.push('ข้อมูลอ่อนไหวบางรายการไม่ระบุ sensitiveData')

  return {
    dept: dept.dept, totalActivities: total,
    ropaScore, lawfulBasisCoverage, retentionCoverage, securityCoverage,
    sensitiveHandled: sensitiveOk, overallScore, grade, issues,
  }
}

export interface OrganizationComplianceReport {
  generatedAt: string
  totalDepts: number
  totalActivities: number
  orgScore: number
  grade: 'A' | 'B' | 'C' | 'D' | 'F'
  depts: DeptComplianceScore[]
  topIssues: string[]
  criticalDepts: string[]   // แผนกที่ grade D หรือ F
}

export function scoreOrganizationCompliance(
  depts: { dept: string; activities: RopaActivity[] }[]
): OrganizationComplianceReport {
  const scores = depts.map(scoreDeptCompliance)
  const totalActivities = scores.reduce((s, d) => s + d.totalActivities, 0)
  const orgScore = Math.round(scores.reduce((s, d) => s + d.overallScore, 0) / scores.length)
  const grade: OrganizationComplianceReport['grade'] =
    orgScore >= 90 ? 'A' : orgScore >= 75 ? 'B' : orgScore >= 60 ? 'C' : orgScore >= 45 ? 'D' : 'F'

  const issueMap: Record<string, number> = {}
  scores.forEach(d => d.issues.forEach(i => { issueMap[i] = (issueMap[i] ?? 0) + 1 }))
  const topIssues = Object.entries(issueMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([issue, count]) => `${issue} (${count} แผนก)`)

  return {
    generatedAt: new Date().toISOString(),
    totalDepts: depts.length,
    totalActivities,
    orgScore,
    grade,
    depts: scores.sort((a, b) => a.overallScore - b.overallScore),
    topIssues,
    criticalDepts: scores.filter(d => d.grade === 'D' || d.grade === 'F').map(d => d.dept),
  }
}
