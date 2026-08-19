import { NextResponse } from 'next/server'
import { verifyToken } from '@/lib/employee-store'
import { createIncident, CATEGORIES } from '@/lib/incident-store'
import { audit, maskIp } from '@/lib/audit'

export const dynamic = 'force-dynamic'
export const revalidate = 0

/**
 * รับแจ้งเหตุการรั่วไหลของข้อมูลจากพนักงาน
 *
 * ต้องยืนยันด้วยรหัสพนักงานก่อน เพื่อกันการแจ้งเท็จจากบุคคลภายนอก
 * ซึ่งจะทำให้นาฬิกา 72 ชั่วโมงตาม ม.37(4) เดินโดยไม่มีเหตุจริง
 * แต่ระบบเก็บเพียงค่าอ้างอิงที่ย้อนกลับไม่ได้ จึงไม่ทราบว่าผู้แจ้งคือใคร
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    token?: string; category?: string; description?: string
    discoveredAt?: string; affectedScope?: string; dept?: string
  }

  const idHash = body.token ? verifyToken(body.token) : null
  if (!idHash) {
    return NextResponse.json(
      { ok: false, error: 'การยืนยันตัวตนหมดอายุ กรุณายืนยันด้วยรหัสพนักงานอีกครั้ง' },
      { status: 401 })
  }

  const category = (body.category ?? '').trim()
  if (!CATEGORIES.includes(category as typeof CATEGORIES[number])) {
    return NextResponse.json({ ok: false, error: 'กรุณาเลือกลักษณะของเหตุการณ์' }, { status: 400 })
  }

  const description = (body.description ?? '').trim()
  if (description.length < 20) {
    return NextResponse.json(
      { ok: false, error: 'กรุณาอธิบายเหตุการณ์อย่างน้อย 20 ตัวอักษร เพื่อให้ DPO ประเมินความเสี่ยงได้' },
      { status: 400 })
  }

  const rec = await createIncident({
    reporterHash: idHash,
    reporterDept: (body.dept ?? '').trim() || 'ไม่ระบุแผนก',
    category,
    description,
    discoveredAt: (body.discoveredAt ?? '').trim() || 'ไม่ระบุ',
    affectedScope: (body.affectedScope ?? '').trim() || 'ไม่ทราบ',
  })

  if (!rec) {
    return NextResponse.json({ ok: false, error: 'ระบบบันทึกยังไม่พร้อมใช้งาน กรุณาโทรแจ้ง DPO ทันที' }, { status: 503 })
  }

  await audit({
    actor: 'พนักงาน (ยืนยันด้วยรหัสพนักงาน)',
    action: 'incident.report',
    target: rec.id,
    detail: `${rec.category} · ${rec.reporterDept}`,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({
    ok: true,
    id: rec.id,
    notice: 'รับแจ้งแล้ว ระบบเริ่มนับเวลา 72 ชั่วโมงที่ต้องแจ้งสำนักงานตาม ม.37(4) ทันที ' +
      'หากเหตุกำลังดำเนินอยู่หรืออาจกระทบคนจำนวนมาก กรุณาโทรแจ้ง DPO ควบคู่ไปด้วย',
    law_reference: 'พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 ม.37(4)',
  })
}
