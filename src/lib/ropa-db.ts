import ropaData from '@/data/ropa-data.json'
import { RBF_ADDITIONS } from '@/data/rbf-additions'

export interface RopaActivity {
  id: string
  dept: string
  activity: string
  docRef: string
  purpose: string
  dataSubject: string
  dataTypes: string
  recipients: string
  retention: string
  securityMeasures: string
  lawfulBasis: string
  lawSection: string
  lawDoc: string
  sensitive: boolean
  sensitiveData: string
  dataSource: string
  storageLocation: string
}

export interface DeptSummary {
  dept: string
  count: number
  activities: RopaActivity[]
}

const _base = ropaData as {
  generatedAt: string
  sourceFile: string
  total: number
  departments: DeptSummary[]
}

// Merge RBF-specific additions into existing departments
const _depts: DeptSummary[] = _base.departments.map((d) => {
  const extras = RBF_ADDITIONS.filter((a) => a.dept === d.dept)
  if (extras.length === 0) return d
  return { ...d, count: d.count + extras.length, activities: [...d.activities, ...extras] }
})

export const ROPA_DB = {
  ..._base,
  total: _base.total + RBF_ADDITIONS.length,
  departments: _depts,
}

export function getAllDepts(): DeptSummary[] {
  return ROPA_DB.departments
}

export function getDept(name: string): DeptSummary | undefined {
  return ROPA_DB.departments.find((d) => d.dept === name)
}

export function getDeptLawful(dept: DeptSummary): string {
  // Find the most common lawSection
  const counts: Record<string, number> = {}
  for (const a of dept.activities) {
    const k = a.lawSection || 'ม.24'
    counts[k] = (counts[k] ?? 0) + 1
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'ม.24'
}

export function countSensitive(dept: DeptSummary): number {
  return dept.activities.filter((a) => a.sensitive).length
}
