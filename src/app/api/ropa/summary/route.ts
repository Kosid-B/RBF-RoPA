import { NextResponse } from 'next/server'
import { getAllDepts, getDeptLawful, countSensitive, ROPA_DB } from '@/lib/ropa-db'

export const dynamic = 'force-static'

export interface DeptSummaryItem {
  dept: string
  count: number
  mainLawful: string
  sensitiveCount: number
}

export interface BasisDistItem {
  basis: string
  count: number
  pct: number
}

export interface RopaSummary {
  total: number
  depts: DeptSummaryItem[]
  basisDist: BasisDistItem[]
}

export async function GET() {
  const depts = getAllDepts()
  const total = ROPA_DB.total

  const counts = new Map<string, number>()
  for (const d of depts) {
    for (const a of d.activities) {
      const k = a.lawSection || '(ไม่ระบุ)'
      counts.set(k, (counts.get(k) ?? 0) + 1)
    }
  }

  const summary: RopaSummary = {
    total,
    depts: depts.map((d) => ({
      dept: d.dept,
      count: d.count,
      mainLawful: getDeptLawful(d),
      sensitiveCount: countSensitive(d),
    })),
    basisDist: [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([basis, count]) => ({ basis, count, pct: Math.round((count / total) * 100) })),
  }
  return NextResponse.json(summary, {
    headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' },
  })
}
