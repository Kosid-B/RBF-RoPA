import { NextResponse } from 'next/server'
import { findEmployee, issueToken } from '@/lib/employee-store'
import { openSession } from '@/lib/awareness-store'

export const dynamic = 'force-dynamic'
export const revalidate = 0

/**
 * ยืนยันว่าเป็นพนักงานบริษัทจากอีเมลบริษัทหรือรหัสพนักงาน
 * ตัวระบุที่กรอกเข้ามาถูกแฮชเพื่อเทียบเท่านั้น ไม่ถูกบันทึกลงที่ใด
 */
export async function POST(req: Request) {
  let body: { identifier?: string; subject?: string; track?: boolean }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }

  const identifier = (body.identifier ?? '').trim()
  const subject = (body.subject ?? 'employee').trim()

  if (!identifier) {
    return NextResponse.json({ ok: false, error: 'กรุณากรอกอีเมลบริษัทหรือรหัสพนักงาน' }, { status: 400 })
  }

  const found = await findEmployee(identifier)

  if (!found.ok) {
    if (found.reason === 'format') {
      return NextResponse.json(
        { ok: false, error: 'รูปแบบไม่ถูกต้อง — กรอกอีเมลบริษัท หรือรหัสพนักงาน 3–20 ตัวอักษร' },
        { status: 400 })
    }
    if (found.reason === 'unavailable') {
      return NextResponse.json(
        { ok: false, error: 'ระบบทะเบียนพนักงานยังไม่พร้อมใช้งาน กรุณาติดต่อ DPO' },
        { status: 503 })
    }
    // ไม่พบในทะเบียน — ข้อความเดียวกันทุกกรณีเพื่อไม่ให้ใช้หน้านี้ตรวจสอบว่าใครเป็นพนักงาน
    return NextResponse.json(
      { ok: false, error: 'ไม่พบข้อมูลนี้ในทะเบียนพนักงาน กรุณาตรวจสอบอีกครั้ง หรือติดต่อฝ่ายบุคคล' },
      { status: 404 })
  }

  // เปิดบันทึกการอ่านประกาศเฉพาะเมื่อยืนยันตัวตนเพื่อเข้าอ่านประกาศจริง
  // การยืนยันจากหน้าแรกเพื่อให้คะแนนบทความ ไม่นับเป็นการเปิดอ่านประกาศ
  // มิฉะนั้นสถิติการรับทราบตาม ม.23 จะสูงเกินจริงและใช้เป็นหลักฐานไม่ได้
  if (body.track !== false) {
    await openSession(found.idHash, found.employee, subject)
  }

  return NextResponse.json({
    ok: true,
    token: issueToken(found.idHash),
    name: found.employee.name,
    dept: found.employee.dept,
  })
}
