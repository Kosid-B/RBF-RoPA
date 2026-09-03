import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import { getRopaEdits, markReviewed, revertRopaEdit, decideBasis } from '@/lib/ropa-edit-store'
import ropa from '@/data/ropa-data.json'

export const dynamic = 'force-dynamic'
export const revalidate = 0

type Row = { id: string; dept: string; activity: string }

async function requireDpo() {
  const s = await getServerSession(authOptions)
  const role = (s?.user as { role?: string } | undefined)?.role
  return role === 'admin' || role === 'dpo' ? s : null
}

export async function GET() {
  if (!(await requireDpo())) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }
  const edits = await getRopaEdits()
  const rows = Object.values(edits)
    .map(e => {
      const act = (ropa as Row[]).find(r => r.id === e.id)
      return { ...e, activity: act?.activity ?? e.id }
    })
    .sort((a, b) => b.at.localeCompare(a.at))
  return NextResponse.json({ edits: rows })
}

/** DPO รับทราบ หรือย้อนกลับเป็นค่าเดิม */
export async function PATCH(req: Request) {
  const session = await requireDpo()
  if (!session) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const body = (await req.json()) as {
    id?: string; action?: 'review' | 'revert' | 'approve_basis' | 'reject_basis'
  }
  if (!body.id || !body.action) {
    return NextResponse.json({ error: 'ข้อมูลไม่ครบถ้วน' }, { status: 400 })
  }

  const actor = session.user?.email ?? 'unknown'

  /**
   * การอนุมัติฐานกฎหมายเป็นการตัดสินใจที่มีผลต่อสิทธิของเจ้าของข้อมูล
   * จึงแยกจากการสอบทานการแก้ไขข้อเท็จจริง และบันทึกผู้ตัดสินไว้ต่างหาก
   */
  if (body.action === 'approve_basis' || body.action === 'reject_basis') {
    const decision = body.action === 'approve_basis' ? 'approved' : 'rejected'
    const rec = await decideBasis(body.id, decision, actor)
    if (!rec) {
      return NextResponse.json({ error: 'ไม่พบข้อเสนอฐานกฎหมายของรายการนี้' }, { status: 404 })
    }
    await audit({
      actor, action: 'ropa.basis_decide', target: body.id,
      detail: `${decision} · ${rec.basis?.recommendedBasis ?? ''}`,
      ip: maskIp(req.headers.get('x-forwarded-for')),
    })
    return NextResponse.json({ ok: true, record: rec })
  }

  if (body.action === 'revert') {
    const cur = (await getRopaEdits())[body.id]
    if (!cur) return NextResponse.json({ error: 'ไม่พบรายการแก้ไขนี้' }, { status: 404 })
    await revertRopaEdit(body.id)
    await audit({
      actor, action: 'ropa.edit_revert', target: body.id,
      detail: `ย้อนกลับค่าเดิม ${Object.keys(cur.values).join(', ')}`,
      ip: maskIp(req.headers.get('x-forwarded-for')),
    })
    return NextResponse.json({ ok: true, reverted: true })
  }

  const rec = await markReviewed(body.id, actor)
  if (!rec) return NextResponse.json({ error: 'ไม่พบรายการแก้ไขนี้' }, { status: 404 })
  return NextResponse.json({ ok: true, record: rec })
}
