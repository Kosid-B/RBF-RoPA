import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { audit, maskIp } from '@/lib/audit'
import {
  getObjections, createObjection, decideObjection,
  OBJECTION_STATUSES, type ObjectionStatus,
} from '@/lib/objection-store'
import ropa from '@/data/ropa-data.json'

export const dynamic = 'force-dynamic'
export const revalidate = 0

type Row = { id: string; dept: string; activity: string }

async function requireDpo() {
  const s = await getServerSession(authOptions)
  const role = (s?.user as { role?: string } | undefined)?.role
  return role === 'admin' || role === 'dpo' ? s : null
}

/** ทะเบียนคำคัดค้านทั้งหมด — DPO เท่านั้น */
export async function GET() {
  if (!(await requireDpo())) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }
  return NextResponse.json({ objections: Object.values(await getObjections()) })
}

/**
 * ยื่นคำคัดค้าน — เปิดให้เจ้าของข้อมูลใช้ได้โดยไม่ต้องเข้าสู่ระบบ
 * เพราะสิทธิตาม ม.32 เป็นของเจ้าของข้อมูลทุกคน มิใช่เฉพาะผู้มีบัญชีในระบบ
 */
export async function POST(req: Request) {
  const body = (await req.json()) as {
    activityId?: string; identifier?: string; reason?: string; keepContact?: boolean
  }

  const act = (ropa as Row[]).find(r => r.id === body.activityId)
  if (!act) {
    return NextResponse.json({ error: 'ไม่พบกิจกรรมที่ต้องการคัดค้าน' }, { status: 404 })
  }
  const identifier = (body.identifier ?? '').trim()
  if (identifier.length < 6) {
    return NextResponse.json(
      { error: 'ต้องระบุอีเมลหรือเบอร์โทรศัพท์ เพื่อให้ผู้ควบคุมข้อมูลติดต่อกลับและตรวจสอบตัวตนได้' },
      { status: 400 })
  }
  const reason = (body.reason ?? '').trim()
  if (reason.length < 10) {
    return NextResponse.json({ error: 'กรุณาระบุเหตุผลในการคัดค้านพอสมควร' }, { status: 400 })
  }

  const rec = await createObjection({
    activityId: act.id,
    activityName: act.activity,
    dept: act.dept,
    reason,
    // เก็บช่องทางติดต่อเฉพาะเมื่อเจ้าของข้อมูลเลือกให้เก็บ ตามหลักเก็บเท่าที่จำเป็น ม.22
    contactNote: body.keepContact ? identifier : '',
  }, identifier)

  if (!rec) {
    return NextResponse.json({ error: 'ระบบบันทึกยังไม่พร้อมใช้งาน' }, { status: 503 })
  }

  await audit({
    actor: 'ผู้ใช้สิทธิ (ไม่ระบุตัวตน)',
    action: 'objection.create',
    target: act.id,
    detail: `ระงับการประมวลผลตาม ม.32 · ${act.dept}`,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({
    ok: true,
    id: rec.id,
    status: rec.status,
    notice: 'ระบบระงับการประมวลผลกิจกรรมนี้สำหรับข้อมูลของท่านไว้แล้ว ' +
      'ผู้ควบคุมข้อมูลจะพิจารณาว่ามีเหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่าหรือไม่ ' +
      'และแจ้งผลกลับภายใน 30 วัน',
    law_reference: 'พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 ม.32',
  })
}

/** DPO ตัดสินคำคัดค้าน */
export async function PATCH(req: Request) {
  const session = await requireDpo()
  if (!session) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const body = (await req.json()) as { id?: string; status?: ObjectionStatus; grounds?: string }
  if (!body.id || !body.status || !OBJECTION_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: 'ข้อมูลไม่ครบถ้วน' }, { status: 400 })
  }

  /**
   * ม.32 ให้ยกคำคัดค้านได้เฉพาะเมื่อพิสูจน์ได้ว่ามีเหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่า
   * ระบบจึงบังคับให้บันทึกเหตุผลเป็นลายลักษณ์อักษร มิฉะนั้นไม่มีหลักฐานว่าได้พิสูจน์แล้ว
   */
  if (body.status === 'overridden' && (body.grounds ?? '').trim().length < 20) {
    return NextResponse.json(
      { error: 'การยกคำคัดค้านต้องระบุเหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่าสิทธิของเจ้าของข้อมูล ตาม ม.32' },
      { status: 400 })
  }

  const actor = session.user?.email ?? 'unknown'
  const rec = await decideObjection(body.id, body.status, body.grounds ?? '', actor)
  if (!rec) {
    return NextResponse.json({ error: 'ไม่พบคำคัดค้านนี้' }, { status: 404 })
  }

  await audit({
    actor,
    action: 'objection.decide',
    target: rec.activityId,
    detail: `${body.id} → ${rec.status}`,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({ ok: true, record: rec })
}
