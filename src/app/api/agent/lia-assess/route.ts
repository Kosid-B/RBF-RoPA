import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { maskIp } from '@/lib/audit'
import { assessActivity } from '@/lib/lia-engine'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

/** ประเมินกิจกรรมทีละรายการ ตรรกะทั้งหมดอยู่ใน lia-engine เพื่อให้ตรงกับการประเมินเป็นชุด */
export async function POST(req: Request) {
  try {
    const s = await getServerSession(authOptions)
    const role = (s?.user as { role?: string } | undefined)?.role
    if (!s?.user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 })
    }
    if (!['admin', 'dpo', 'dept_head'].includes(role ?? '')) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์สั่งประเมิน' }, { status: 403 })
    }

    const body = (await req.json()) as { id?: string; purpose?: string }
    if (!body.id) {
      return NextResponse.json({ error: 'ไม่ได้ระบุกิจกรรม' }, { status: 400 })
    }

    const result = await assessActivity(
      body.id, body.purpose, s.user?.email ?? 'unknown', maskIp(req.headers.get('x-forwarded-for')))

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    return NextResponse.json({
      ok: true,
      assessment: result.assessment,
      stored: result.stored,
      activity: { id: result.activity.id, dept: result.activity.dept, activity: result.activity.activity },
      notice: 'ผลนี้เป็นข้อเสนอของระบบ ต้องผ่านการพิจารณาของ DPO ก่อนใช้อ้างอิง ตาม ม.41',
      law_reference: 'พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 ม.19, 21, 22, 24, 26, 32',
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[lia-assess]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
