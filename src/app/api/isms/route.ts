import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import { getSoa, setControl, STATUSES, type ControlStatus } from '@/lib/isms-store'
import controls from '@/data/isms-controls.json'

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
  return NextResponse.json({ controls, records: await getSoa() })
}

export async function POST(req: Request) {
  const session = await requireDpo()
  if (!session) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const body = (await req.json()) as {
    code?: string; status?: ControlStatus
    justification?: string; evidence?: string; owner?: string; dueDate?: string
  }

  if (!body.code || !controls.some(c => c.code === body.code)) {
    return NextResponse.json({ error: 'ไม่พบมาตรการนี้' }, { status: 404 })
  }
  if (body.status && !STATUSES.includes(body.status)) {
    return NextResponse.json({ error: 'สถานะไม่ถูกต้อง' }, { status: 400 })
  }

  // ข้อ 6.1.3 บังคับให้ระบุเหตุผลของทุกมาตรการที่ตัดสินใจไม่นำมาใช้
  if (body.status === 'na' && !(body.justification ?? '').trim()) {
    return NextResponse.json(
      { error: 'มาตรการที่ไม่นำมาใช้ ต้องระบุเหตุผลตามข้อ 6.1.3' },
      { status: 400 })
  }

  const actor = session.user?.email ?? 'unknown'
  const rec = await setControl(body.code, body, actor)
  if (!rec) {
    return NextResponse.json({ error: 'ระบบบันทึกยังไม่พร้อมใช้งาน' }, { status: 503 })
  }

  await audit({
    actor, action: 'isms.control_update',
    target: body.code, detail: rec.status,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({ ok: true, record: rec })
}
