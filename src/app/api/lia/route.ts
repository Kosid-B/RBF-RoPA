import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getLiaRecords, setLiaRecord, LIA_STAGES, type LiaStage } from '@/lib/lia-store'
import { audit, maskIp } from '@/lib/audit'
import { blockedActivities } from '@/lib/objection-store'
import items from '@/data/lia-items.json'

export const dynamic = 'force-dynamic'
export const revalidate = 0

/** อ่านได้ทุกคนที่ล็อกอิน — แก้ไขได้เฉพาะ DPO, admin และหัวหน้าแผนก */
async function session() {
  return getServerSession(authOptions)
}
function role(s: Awaited<ReturnType<typeof session>>) {
  return (s?.user as { role?: string } | undefined)?.role
}

export async function GET() {
  const s = await session()
  if (!s?.user) {
    return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 })
  }
  const records = await getLiaRecords()
  return NextResponse.json({
    items,
    records,
    // กิจกรรมที่ถูกระงับตาม ม.32 ต้องแสดงให้เห็นในทะเบียน LIA
    // เพราะการอนุมัติ LIA ไม่ทำให้การประมวลผลที่ถูกคัดค้านกลับมาทำได้
    blocked: await blockedActivities(),
    canEdit: ['admin', 'dpo', 'dept_head'].includes(role(s) ?? ''),
  })
}

export async function POST(req: Request) {
  const s = await session()
  if (!s?.user) {
    return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 })
  }
  if (!['admin', 'dpo', 'dept_head'].includes(role(s) ?? '')) {
    return NextResponse.json({ error: 'ไม่มีสิทธิ์แก้ไข' }, { status: 403 })
  }

  const body = (await req.json()) as {
    id?: string
    stage?: LiaStage
    safeguards?: string[]
    objectionChannel?: string
    note?: string
    reviewDue?: string
  }

  const item = items.find(i => i.id === body.id)
  if (!body.id || !item) {
    return NextResponse.json({ error: 'ไม่พบกิจกรรมนี้ในรายการ LIA' }, { status: 404 })
  }

  /**
   * บังคับขอบเขตข้อมูลที่ชั้นเข้าถึงแทน Row Level Security
   * หัวหน้าแผนกแก้ไขได้เฉพาะกิจกรรมของแผนกตนเอง เพื่อจำกัดสิทธิเท่าที่จำเป็น
   * ตามข้อ 4(6)(ก) ของประกาศ คคส. พ.ศ. 2565 ที่กำหนดหลักสิทธิขั้นต่ำ
   */
  if (role(s) === 'dept_head') {
    const own = (s.user as { dept?: string } | undefined)?.dept ?? ''
    if (!own || own !== item.dept) {
      return NextResponse.json(
        { error: 'หัวหน้าแผนกแก้ไขได้เฉพาะกิจกรรมของแผนกตนเอง' }, { status: 403 })
    }
  }
  if (body.stage && !LIA_STAGES.includes(body.stage)) {
    return NextResponse.json({ error: 'สถานะไม่ถูกต้อง' }, { status: 400 })
  }

  // กิจกรรมที่มีคำคัดค้านค้างอยู่ ยังอนุมัติให้ประมวลผลต่อไม่ได้
  // ต้องตัดสินคำคัดค้านที่หน้าคำคัดค้านก่อน มิฉะนั้นจะขัดกับ ม.32
  if (body.stage === 'active') {
    const blocked = await blockedActivities()
    if (blocked[body.id]) {
      return NextResponse.json(
        { error: 'กิจกรรมนี้มีคำคัดค้านตาม ม.32 ที่ยังไม่ได้ตัดสิน จึงยังอนุมัติให้ใช้ฐาน ม.24(5) ไม่ได้' },
        { status: 409 })
    }
  }

  // การเลื่อนเข้าสถานะอนุมัติต้องมีมาตรการคุ้มครองและช่องทางคัดค้านครบก่อน
  if (body.stage === 'active') {
    const cur = (await getLiaRecords())[body.id]
    const safeguards = body.safeguards ?? cur?.safeguards ?? []
    const channel = body.objectionChannel ?? cur?.objectionChannel ?? ''
    if (!safeguards.length || !channel.trim()) {
      return NextResponse.json(
        { error: 'ต้องระบุมาตรการคุ้มครองอย่างน้อยหนึ่งข้อ และช่องทางใช้สิทธิคัดค้านตาม ม.32 ก่อนอนุมัติ' },
        { status: 400 })
    }
    // LIA ที่อนุมัติแล้วต้องมีรอบทบทวน มิฉะนั้นจะกลายเป็นเอกสารที่ไม่มีวันหมดอายุ
    // ซึ่งขัดกับหลักที่ต้องทบทวนตามสถานะเทคโนโลยีที่เปลี่ยนไป
    const due = body.reviewDue ?? cur?.reviewDue ?? ''
    if (!due.trim()) {
      return NextResponse.json(
        { error: 'ต้องกำหนดรอบทบทวนครั้งถัดไปก่อนอนุมัติ เพราะ LIA ต้องทบทวนเมื่อเทคโนโลยีหรือกิจกรรมเปลี่ยนแปลง' },
        { status: 400 })
    }
    if (role(s) !== 'admin' && role(s) !== 'dpo') {
      return NextResponse.json({ error: 'การอนุมัติทำได้เฉพาะ DPO หรือ Admin' }, { status: 403 })
    }
  }

  const actor = s.user?.email ?? 'unknown'
  const record = await setLiaRecord(body.id, body, actor)
  if (!record) {
    return NextResponse.json({ error: 'ระบบบันทึกยังไม่พร้อมใช้งาน' }, { status: 503 })
  }

  await audit({
    actor,
    action: body.stage === 'active' ? 'lia.approve' : 'lia.stage_change',
    target: body.id,
    detail: `→ ${record.stage}`,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({ ok: true, record })
}
