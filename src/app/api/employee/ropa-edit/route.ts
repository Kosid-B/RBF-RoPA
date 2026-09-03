import { NextResponse } from 'next/server'
import { verifyToken, employeeByHash } from '@/lib/employee-store'
import {
  saveRopaEdit, getRopaEdits, EDITABLE_FIELDS, type EditableField,
} from '@/lib/ropa-edit-store'
import { audit, maskIp } from '@/lib/audit'
import { can } from '@/lib/rbac'
import ropa from '@/data/ropa-data.json'

export const dynamic = 'force-dynamic'
export const revalidate = 0

type Row = Record<string, string | boolean> & { id: string; dept: string }

/** ความยาวสูงสุดต่อช่อง กันการยัดข้อความจำนวนมากเข้าทะเบียน */
const MAX_LEN = 600

export async function POST(req: Request) {
  const ip = maskIp(req.headers.get('x-forwarded-for'))
  const body = (await req.json().catch(() => ({}))) as {
    token?: string; id?: string; patch?: Record<string, string>
  }

  const idHash = body.token ? verifyToken(body.token) : null
  if (!idHash) {
    return NextResponse.json(
      { ok: false, error: 'การยืนยันตัวตนหมดอายุ กรุณายืนยันด้วยรหัสพนักงานอีกครั้ง' },
      { status: 401 })
  }

  const me = await employeeByHash(idHash)
  if (!me) {
    return NextResponse.json({ ok: false, error: 'ไม่พบข้อมูลผู้ใช้ในทะเบียนพนักงาน' }, { status: 403 })
  }

  const act = (ropa as Row[]).find(r => r.id === body.id)
  if (!act) {
    return NextResponse.json({ ok: false, error: 'ไม่พบกิจกรรมนี้ในทะเบียน' }, { status: 404 })
  }

  // ตรวจสิทธิ์จากแบบจำลอง RBAC แหล่งเดียว มิใช่เขียนเงื่อนไขซ้ำในแต่ละปลายทาง
  if (!can('employee_code', 'ropa.edit.own_dept')) {
    return NextResponse.json({ ok: false, error: 'ช่องทางนี้ไม่มีสิทธิ์แก้ไขทะเบียน' }, { status: 403 })
  }

  /**
   * ขอบเขตของสิทธิ์คือแผนกตนเอง ตามที่กำหนดไว้ในแบบจำลอง RBAC
   * เนื่องจากรหัสพนักงานเป็นตัวเลขที่คาดเดาได้ หากเปิดให้แก้ได้ทั้งทะเบียน
   * ผู้ที่เดารหัสได้เพียงรหัสเดียวจะแก้ไขทะเบียนของทั้งบริษัทได้
   */
  if (!me.dept || me.dept === 'รอระบุแผนก') {
    return NextResponse.json(
      { ok: false, error: 'ทะเบียนพนักงานยังไม่ได้ระบุแผนกของท่าน จึงยังกำหนดขอบเขตการแก้ไขไม่ได้ กรุณาติดต่อฝ่ายบุคคลหรือ DPO' },
      { status: 403 })
  }
  if (me.dept !== act.dept) {
    return NextResponse.json(
      { ok: false, error: `แก้ไขได้เฉพาะกิจกรรมของแผนกตนเอง กิจกรรมนี้เป็นของแผนก ${act.dept}` },
      { status: 403 })
  }

  // ตรวจช่องที่ส่งมาว่าอยู่ในรายการที่อนุญาต ฐานกฎหมายและธงข้อมูลอ่อนไหวแก้ที่นี่ไม่ได้
  const patch: Partial<Record<EditableField, string>> = {}
  const originalNow: Partial<Record<EditableField, string>> = {}
  for (const [k, v] of Object.entries(body.patch ?? {})) {
    if (!EDITABLE_FIELDS.includes(k as EditableField)) {
      return NextResponse.json({ ok: false, error: `ช่อง ${k} ไม่อนุญาตให้แก้ไข` }, { status: 400 })
    }
    const val = String(v ?? '').trim()
    if (val.length > MAX_LEN) {
      return NextResponse.json({ ok: false, error: `ข้อความในช่องยาวเกิน ${MAX_LEN} ตัวอักษร` }, { status: 400 })
    }
    patch[k as EditableField] = val
    originalNow[k as EditableField] = String(act[k] ?? '')
  }

  if (!Object.keys(patch).length) {
    return NextResponse.json({ ok: false, error: 'ไม่มีข้อมูลที่ต้องการแก้ไข' }, { status: 400 })
  }

  /**
   * เทียบกับค่าที่มีผลอยู่จริง มิใช่ค่าในไฟล์ต้นฉบับ
   * เพราะหากเคยแก้ไปแล้ว ค่าที่ผู้ใช้เห็นบนหน้าจอคือค่าที่แก้ไว้
   * การเทียบกับไฟล์ต้นฉบับจะทำให้บันทึกซ้ำโดยไม่มีอะไรเปลี่ยน
   */
  const prev = (await getRopaEdits())[act.id]
  const effective = (k: EditableField) => prev?.values[k] ?? originalNow[k] ?? ''

  const changed: Partial<Record<EditableField, string>> = {}
  for (const [k, v] of Object.entries(patch) as [EditableField, string][]) {
    if (v !== effective(k)) changed[k] = v
  }
  if (!Object.keys(changed).length) {
    return NextResponse.json({ ok: false, error: 'ค่าที่กรอกไม่ต่างจากเดิม' }, { status: 400 })
  }

  const rec = await saveRopaEdit(act.id, act.dept, changed, originalNow, idHash, me.dept)
  if (!rec) {
    return NextResponse.json({ ok: false, error: 'ระบบบันทึกยังไม่พร้อมใช้งาน' }, { status: 503 })
  }

  await audit({
    actor: `พนักงานแผนก ${me.dept}`,
    action: 'ropa.edit',
    target: act.id,
    detail: `แก้ไข ${Object.keys(changed).join(', ')}`,
    ip,
  })

  return NextResponse.json({
    ok: true,
    edit: rec,
    notice: 'บันทึกแล้ว การแก้ไขมีผลทันทีและถูกบันทึกไว้ให้ DPO สอบทานย้อนหลัง',
  })
}

/** ดูรายการแก้ไขของแผนกตนเอง */
export async function PUT(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string }
  const idHash = body.token ? verifyToken(body.token) : null
  if (!idHash) {
    return NextResponse.json({ ok: false, error: 'การยืนยันตัวตนหมดอายุ' }, { status: 401 })
  }
  const me = await employeeByHash(idHash)
  if (!me) {
    return NextResponse.json({ ok: false, error: 'ไม่พบข้อมูลผู้ใช้' }, { status: 403 })
  }
  const all = await getRopaEdits()
  const mine = Object.values(all).filter(e => e.dept === me.dept)
  return NextResponse.json({ ok: true, edits: mine })
}
