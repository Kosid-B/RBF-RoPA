import { NextResponse } from 'next/server'
import { getAllDepts } from '@/lib/ropa-db'
import { scoreOrganizationCompliance, scoreDeptCompliance } from '@/lib/validate'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const dept = searchParams.get('dept')

  const allDepts = getAllDepts()

  if (dept) {
    const found = allDepts.find(d => d.dept === dept)
    if (!found) return NextResponse.json({ error: `ไม่พบแผนก "${dept}"` }, { status: 404 })
    return NextResponse.json(scoreDeptCompliance(found))
  }

  const report = scoreOrganizationCompliance(allDepts)
  return NextResponse.json(report)
}
