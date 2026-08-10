import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import { getLiaRecords } from '@/lib/lia-store'
import { getDispatches, setDispatch, DISPATCH_STATUSES, type DispatchStatus } from '@/lib/dispatch-store'
import items from '@/data/lia-items.json'

export const dynamic = 'force-dynamic'
export const revalidate = 0

type Item = { id: string; dept: string; activity: string; purpose: string; sensitive: boolean }

async function requireDpo() {
  const s = await getServerSession(authOptions)
  const role = (s?.user as { role?: string } | undefined)?.role
  return role === 'admin' || role === 'dpo' ? s : null
}

/** สรุปผลการประเมินรายแผนก เพื่อให้ DPO พิจารณาอนุมัติเป็นกลุ่ม */
export async function GET() {
  if (!(await requireDpo())) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const records = await getLiaRecords()
  const dispatches = await getDispatches()

  const byDept: Record<string, {
    dept: string
    total: number
    assessed: number
    /** ไม่ต้องทำ LIA เพราะฐานที่ควรใช้ไม่ใช่ ม.24(5) */
    notRequired: number
    basisChanged: number
    outcome: { pass: number; conditional: number; fail: number }
    sensitive: number
    warnings: number
    activities: {
      id: string; activity: string
      assessed: boolean
      currentBasis: string; recommendedBasis: string
      liaRequired: boolean; balancingOutcome: string
      sensitive: boolean; summary: string
      warningCount: number
    }[]
  }> = {}

  for (const it of items as Item[]) {
    const d = (byDept[it.dept] ||= {
      dept: it.dept, total: 0, assessed: 0, notRequired: 0, basisChanged: 0,
      outcome: { pass: 0, conditional: 0, fail: 0 }, sensitive: 0, warnings: 0, activities: [],
    })
    const a = records[it.id]?.assessment
    d.total++
    if (it.sensitive) d.sensitive++

    if (a) {
      d.assessed++
      if (!a.liaRequired) d.notRequired++
      if (a.currentBasis && a.currentBasis !== a.recommendedBasis) d.basisChanged++
      if (a.balancingOutcome in d.outcome) d.outcome[a.balancingOutcome]++
      d.warnings += a.warnings.length
    }

    d.activities.push({
      id: it.id,
      activity: it.activity,
      assessed: !!a,
      currentBasis: a?.currentBasis ?? '',
      recommendedBasis: a?.recommendedBasis ?? '',
      liaRequired: a?.liaRequired ?? true,
      balancingOutcome: a?.balancingOutcome ?? '',
      sensitive: it.sensitive,
      summary: a?.summary ?? '',
      warningCount: a?.warnings.length ?? 0,
    })
  }

  return NextResponse.json({
    depts: Object.values(byDept).sort((a, b) => b.total - a.total),
    dispatches,
  })
}

/** DPO อนุมัติผลของทั้งแผนกในครั้งเดียว */
export async function POST(req: Request) {
  const session = await requireDpo()
  if (!session) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const body = (await req.json()) as { dept?: string; status?: DispatchStatus; note?: string }
  if (!body.dept || !body.status || !DISPATCH_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: 'ข้อมูลไม่ครบถ้วน' }, { status: 400 })
  }

  const deptItems = (items as Item[]).filter(i => i.dept === body.dept)
  if (!deptItems.length) {
    return NextResponse.json({ error: 'ไม่พบแผนกนี้ในทะเบียน LIA' }, { status: 404 })
  }

  /**
   * อนุมัติเป็นกลุ่มได้เฉพาะเมื่อประเมินครบทุกกิจกรรมของแผนกแล้ว
   * มิฉะนั้น DPO จะอนุมัติสิ่งที่ยังไม่ได้อ่าน ซึ่งขัดกับหน้าที่ตรวจสอบตาม ม.41
   */
  if (body.status === 'approved') {
    const records = await getLiaRecords()
    const pending = deptItems.filter(i => !records[i.id]?.assessment)
    if (pending.length) {
      return NextResponse.json(
        { error: `ยังประเมินไม่ครบ เหลืออีก ${pending.length} กิจกรรมในแผนกนี้ จึงยังอนุมัติทั้งกลุ่มไม่ได้` },
        { status: 409 })
    }
  }

  const actor = session.user?.email ?? 'unknown'
  const rec = await setDispatch(body.dept, {
    status: body.status,
    itemCount: deptItems.length,
    note: body.note,
  }, actor)

  if (!rec) {
    return NextResponse.json({ error: 'ระบบบันทึกยังไม่พร้อมใช้งาน' }, { status: 503 })
  }

  await audit({
    actor,
    action: 'lia.dispatch',
    target: body.dept,
    detail: `${rec.status} · ${rec.itemCount} กิจกรรม`,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({ ok: true, record: rec })
}
