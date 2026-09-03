import { NextResponse } from 'next/server'
import { verifyToken, employeeByHash } from '@/lib/employee-store'
import {
  saveRopaEdit, getRopaEdits, EDITABLE_FIELDS, type EditableField,
} from '@/lib/ropa-edit-store'
import { audit, maskIp } from '@/lib/audit'
import { can, employeePrincipal, ROLE_LABEL } from '@/lib/rbac'
import { setBasisProposal } from '@/lib/ropa-edit-store'
import { assessActivity } from '@/lib/lia-engine'
import ropa from '@/data/ropa-data.json'

export const maxDuration = 60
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

  /**
   * ระดับสิทธิ์ขึ้นกับว่าทะเบียนพนักงานระบุหน่วยงานไว้แล้วหรือยัง
   * ยังไม่ระบุ = ดูได้อย่างเดียว · ระบุแล้ว = แก้ไขของหน่วยงานตนเองได้
   * ตัดสินจากแบบจำลอง RBAC แหล่งเดียว มิใช่เขียนเงื่อนไขซ้ำในแต่ละปลายทาง
   */
  const principal = employeePrincipal(me.dept)
  if (!can(principal, 'ropa.edit.own_dept')) {
    return NextResponse.json({
      ok: false,
      principal,
      error: 'ทะเบียนพนักงานยังไม่ได้ระบุหน่วยงานของท่าน สิทธิ์ปัจจุบันคือดูทะเบียนได้อย่างเดียว ' +
        'กรุณาติดต่อฝ่ายบุคคลหรือ DPO เพื่อระบุหน่วยงาน จึงจะแก้ไขได้',
    }, { status: 403 })
  }

  // ขอบเขตของสิทธิ์คือหน่วยงานตนเอง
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
    detail: `${ROLE_LABEL[principal]} · แก้ไข ${Object.keys(changed).join(', ')}`,
    ip,
  })

  /**
   * วิเคราะห์ฐานการประมวลผลจากข้อเท็จจริงที่แก้ไขใหม่
   * เพราะการเปลี่ยนวัตถุประสงค์หรือผู้รับข้อมูล อาจทำให้ฐานเดิมใช้ไม่ได้อีกต่อไป
   * ผลที่ได้เป็นข้อเสนอ ยังไม่มีผลกับทะเบียนจนกว่า DPO จะอนุมัติตาม ม.41
   */
  let basisNotice = ''
  try {
    const merged = { ...rec.values }
    const assessed = await assessActivity(
      act.id, merged.purpose, `พนักงานหน่วยงาน ${me.dept}`, ip, merged)

    if (assessed.ok) {
      const a = assessed.assessment
      await setBasisProposal(act.id, {
        currentBasis: a.currentBasis,
        recommendedBasis: a.recommendedBasis,
        reason: a.basisReason,
        liaRequired: a.liaRequired,
        sensitiveFlag: a.sensitiveFlag,
        warnings: a.warnings,
        summary: a.summary,
        at: a.at,
        model: a.model,
      })
      basisNotice = a.currentBasis && a.currentBasis !== a.recommendedBasis
        ? `ระบบวิเคราะห์แล้วเสนอให้เปลี่ยนฐานการประมวลผลจาก ${a.currentBasis} เป็น ${a.recommendedBasis} และแจ้ง DPO พิจารณาแล้ว`
        : `ระบบวิเคราะห์แล้วเห็นว่าฐาน ${a.recommendedBasis} ยังเหมาะสม และแจ้ง DPO รับทราบแล้ว`
    } else {
      basisNotice = 'บันทึกการแก้ไขแล้ว แต่ระบบวิเคราะห์ฐานกฎหมายไม่สำเร็จ DPO จะพิจารณาเอง'
    }
  } catch (e) {
    // การวิเคราะห์ล้มเหลวต้องไม่ทำให้การแก้ไขที่บันทึกไปแล้วเสียไป
    console.error('[ropa-edit] basis', (e as Error).message)
    basisNotice = 'บันทึกการแก้ไขแล้ว แต่ระบบวิเคราะห์ฐานกฎหมายไม่สำเร็จ DPO จะพิจารณาเอง'
  }

  return NextResponse.json({
    ok: true,
    edit: rec,
    notice: `บันทึกแล้ว การแก้ไขมีผลทันที · ${basisNotice}`,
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
