import 'server-only'
import rawData from '@/data/ropa-data.json'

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
  sensitiveType?: string
  storageLocation: string
}

export interface DeptSummary {
  dept: string
  count: number
  activities: RopaActivity[]
}

// Lookup constants (no JSON dependency) live in ropa-lookup.ts
export {
  CANONICAL_SUBJECTS,
  CANONICAL_DATA_TYPES,
  SUBJECT_DATA_MAP,
  normaliseSubject,
  isSensitiveDataType,
  getSuggestedDataTypes,
} from './ropa-lookup'
export type { SubjectDataProfile } from './ropa-lookup'

// Group flat array by dept
const _activities = rawData as RopaActivity[]

const _deptMap = new Map<string, RopaActivity[]>()
for (const a of _activities) {
  if (!_deptMap.has(a.dept)) _deptMap.set(a.dept, [])
  _deptMap.get(a.dept)!.push(a)
}

const _departments: DeptSummary[] = Array.from(_deptMap.entries()).map(([dept, activities]) => ({
  dept,
  count: activities.length,
  activities,
}))

export const ROPA_DB = {
  total: _activities.length,
  departments: _departments,
}

export function getAllDepts(): DeptSummary[] {
  return ROPA_DB.departments
}

export function getDept(name: string): DeptSummary | undefined {
  return ROPA_DB.departments.find((d) => d.dept === name)
}

export function getDeptLawful(dept: DeptSummary): string {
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
