import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import {
  getIncidents, updateIncident, INCIDENT_STATUSES, type IncidentStatus,
} from '@/lib/incident-store'

export const dynamic = 'force-dynamic'
export const revalidate = 0

async function requireDpo() {
  const s = await getServerSession(authOptions)
  const role = (s?.user as { role?: string } | undefined)?.role
  return role === 'admin' || role === 'dpo' ? s : null
}

export async function GET() {
  if (!(await requireDpo())) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }
  const all = Object.values(await getIncidents())
    .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt))
  return NextResponse.json({ incidents: all })
}

export async function PATCH(req: Request) {
  const session = await requireDpo()
  if (!session) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const body = (await req.json()) as {
    id?: string; status?: IncidentStatus; riskLevel?: '' | 'low' | 'high'; dpoNote?: string
  }
  if (!body.id || !body.status || !INCIDENT_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: 'ข้อมูลไม่ครบถ้วน' }, { status: 400 })
  }

  /**
   * ม.37(4) ให้ยกเว้นการแจ้งได้เฉพาะเมื่อการละเมิดไม่มีความเสี่ยงต่อสิทธิและเสรีภาพ
   * การสรุปว่าไม่ต้องแจ้งจึงต้องบันทึกเหตุผลไว้เป็นหลักฐาน
   * มิฉะนั้นจะไม่มีสิ่งใดพิสูจน์ได้ว่าได้ประเมินแล้วจริง
   */
  if (body.status === 'no_risk' && (body.dpoNote ?? '').trim().length < 20) {
    return NextResponse.json(
      { error: 'การสรุปว่าไม่ต้องแจ้งสำนักงาน ต้องบันทึกเหตุผลการประเมินความเสี่ยงอย่างน้อย 20 ตัวอักษร ตาม ม.37(4)' },
      { status: 400 })
  }

  const actor = session.user?.email ?? 'unknown'
  const rec = await updateIncident(body.id, body, actor)
  if (!rec) {
    return NextResponse.json({ error: 'ไม่พบเหตุการณ์นี้' }, { status: 404 })
  }

  await audit({
    actor,
    action: 'incident.update',
    target: rec.id,
    detail: `${rec.status}${rec.riskLevel ? ` · ความเสี่ยง ${rec.riskLevel}` : ''}`,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({ ok: true, record: rec })
}
