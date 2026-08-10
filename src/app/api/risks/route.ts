import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import { getRisks, setRisk, TREATMENTS, STATUSES, type Treatment, type RiskStatus } from '@/lib/risk-store'
import seed from '@/data/risk-register.json'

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
  return NextResponse.json({ risks: seed, records: await getRisks() })
}

export async function POST(req: Request) {
  const session = await requireDpo()
  if (!session) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const body = (await req.json()) as {
    id?: string
    likelihood?: number; impact?: number
    treatment?: Treatment; plan?: string
    residualLikelihood?: number; residualImpact?: number
    owner?: string; dueDate?: string; status?: RiskStatus
  }

  const base = seed.find(r => r.id === body.id)
  if (!body.id || !base) {
    return NextResponse.json({ error: 'ไม่พบความเสี่ยงนี้' }, { status: 404 })
  }
  if (body.treatment && !TREATMENTS.includes(body.treatment)) {
    return NextResponse.json({ error: 'วิธีจัดการไม่ถูกต้อง' }, { status: 400 })
  }
  if (body.status && !STATUSES.includes(body.status)) {
    return NextResponse.json({ error: 'สถานะไม่ถูกต้อง' }, { status: 400 })
  }

  // ข้อ 6.1.3 (ฉ) กำหนดให้เจ้าของความเสี่ยงต้องอนุมัติความเสี่ยงคงเหลือ
  // จึงต้องระบุเจ้าของความเสี่ยงก่อนจึงจะกดยอมรับได้
  if (body.status === 'accepted') {
    const owner = body.owner ?? (await getRisks())[body.id]?.owner ?? base.owner
    if (!owner.trim()) {
      return NextResponse.json(
        { error: 'ต้องระบุเจ้าของความเสี่ยงก่อนจึงจะยอมรับความเสี่ยงคงเหลือได้ ตามข้อ 6.1.3' },
        { status: 400 })
    }
  }

  const actor = session.user?.email ?? 'unknown'
  const rec = await setRisk(body.id, body, actor, {
    likelihood: base.likelihood, impact: base.impact,
    treatment: base.treatment as Treatment, plan: base.plan,
    residualLikelihood: base.residualLikelihood, residualImpact: base.residualImpact,
    owner: base.owner, dueDate: base.dueDate,
  })
  if (!rec) {
    return NextResponse.json({ error: 'ระบบบันทึกยังไม่พร้อมใช้งาน' }, { status: 503 })
  }

  await audit({
    actor, action: 'risk.update',
    target: body.id,
    detail: `${rec.status} · คงเหลือ ${rec.residualLikelihood}×${rec.residualImpact}`,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({ ok: true, record: rec })
}
