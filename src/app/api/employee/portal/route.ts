import { NextResponse } from 'next/server'
import { verifyToken, employeeByHash } from '@/lib/employee-store'
import { getRopaEdits, applyEdits } from '@/lib/ropa-edit-store'
import { employeePrincipal, can, ROLE_LABEL, MATRIX } from '@/lib/rbac'
import ropa from '@/data/ropa-data.json'
import lawDocs from '@/data/law-docs.json'

export const dynamic = 'force-dynamic'
export const revalidate = 0

type Row = {
  id: string; dept: string; activity: string; purpose: string
  dataSubject: string; dataTypes: string; recipients: string
  retention: string; securityMeasures: string; storageLocation?: string
  lawSection?: string; lawDoc?: string; sensitive?: boolean; sensitiveType?: string
}

const split = (s: string) =>
  (s || '').split(/[,/\n]/).map(x => x.trim()).filter(Boolean)

/**
 * ข้อมูลสำหรับพนักงานที่ยืนยันตัวตนแล้ว
 *
 * คัดเฉพาะกิจกรรมที่เจ้าของข้อมูลเป็นพนักงาน เพราะพนักงานมีสิทธิได้รับแจ้งตาม ม.23
 * เฉพาะการประมวลผลข้อมูลของตนเอง มิใช่ของลูกค้าหรือคู่ค้า
 * การเปิดทั้งทะเบียนให้ดูจะเกินขอบเขตสิทธิและเปิดเผยข้อมูลการดำเนินงานเกินจำเป็น
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string }
  const idHash = body.token ? verifyToken(body.token) : null
  if (!idHash) {
    return NextResponse.json(
      { ok: false, error: 'การยืนยันตัวตนหมดอายุ กรุณายืนยันด้วยรหัสพนักงานอีกครั้ง' },
      { status: 401 })
  }

  const me = await employeeByHash(idHash)

  // ใช้ค่าที่เจ้าของกิจกรรมแก้ไขแล้วเป็นค่าปัจจุบันเสมอ ทั้งในประกาศและในรายการ
  const edits = await getRopaEdits()
  const merged = applyEdits(ropa as Row[], edits)
  const rows = merged.filter(r => (r.dataSubject || '').includes('พนักงาน'))

  const activities = rows.map(r => ({
    id: r.id,
    dept: r.dept,
    activity: r.activity,
    purpose: r.purpose,
    dataTypes: r.dataTypes,
    recipients: r.recipients || 'ไม่มีการเปิดเผยต่อบุคคลภายนอก',
    retention: r.retention || 'ยังไม่กำหนด',
    basis: r.lawSection || 'อยู่ระหว่างทบทวน',
    lawDoc: r.lawDoc || '',
    sensitive: !!r.sensitive,
    sensitiveType: r.sensitiveType || '',
    // แก้ไขได้เฉพาะเมื่อระบุหน่วยงานแล้ว และเป็นกิจกรรมของหน่วยงานตนเอง
    editable: can(employeePrincipal(me?.dept), 'ropa.edit.own_dept') && me?.dept === r.dept,
    edited: !!edits[r.id],
  })).sort((a, b) => a.dept.localeCompare(b.dept, 'th'))

  const byAct = lawDocs.byActivity as Record<string, { thai: string[]; foreign: string[] }>

  // สรุปสำหรับประกาศความเป็นส่วนตัวเฉพาะพนักงาน ตาม ม.23(1) ถึง (5)
  const uniq = (arr: string[]) => [...new Set(arr)].sort((a, b) => a.localeCompare(b, 'th'))
  const notice = {
    purposes: uniq(rows.flatMap(r => split(r.purpose))).slice(0, 40),
    dataTypes: uniq(rows.flatMap(r => split(r.dataTypes))).slice(0, 40),
    sensitiveTypes: uniq(rows.filter(r => r.sensitive).map(r => r.sensitiveType).filter(Boolean) as string[]),
    recipients: uniq(rows.flatMap(r => split(r.recipients))).slice(0, 30),
    retentions: uniq(rows.map(r => (r.retention || '').trim()).filter(Boolean)).slice(0, 20),
    bases: Object.entries(
      rows.reduce<Record<string, number>>((m, r) => {
        const k = r.lawSection || 'อยู่ระหว่างทบทวน'
        m[k] = (m[k] || 0) + 1
        return m
      }, {})).sort((a, b) => b[1] - a[1]),
    /**
     * ใช้รายชื่อกฎหมายที่ผ่านการทำความสะอาดแล้ว
     * ช่องกฎหมายอ้างอิงในทะเบียนถูกกรอกปนกับสัญญาและแบบฟอร์มภายใน
     * หากแสดงดิบ ๆ พนักงานจะเข้าใจว่าแบบฟอร์มภายในเป็นกฎหมาย
     */
    laws: uniq(rows.flatMap(r => byAct[r.id]?.thai ?? [])),
    foreignLaws: uniq(rows.flatMap(r => byAct[r.id]?.foreign ?? [])),
    depts: uniq(rows.map(r => r.dept)),
    total: rows.length,
    sensitiveCount: rows.filter(r => r.sensitive).length,
  }

  /** กิจกรรมของแผนกตนเองที่แก้ไขได้ รวมกิจกรรมที่เจ้าของข้อมูลมิใช่พนักงานด้วย */
  const myDeptActivities = me?.dept
    ? merged.filter(r => r.dept === me.dept).map(r => ({
        id: r.id, dept: r.dept, activity: r.activity,
        purpose: r.purpose || '', dataSubject: r.dataSubject || '',
        dataTypes: r.dataTypes || '', recipients: r.recipients || '',
        retention: r.retention || '', securityMeasures: r.securityMeasures || '',
        storageLocation: r.storageLocation || '',
        basis: r.lawSection || '', sensitive: !!r.sensitive,
        edited: !!edits[r.id],
      }))
    : []

  const principal = employeePrincipal(me?.dept)

  return NextResponse.json({
    ok: true, notice, activities,
    me: { dept: me?.dept ?? '', name: me?.name ?? '' },
    myDept: myDeptActivities,
    // ฝั่งหน้าจอใช้ค่าเหล่านี้แสดงผล ส่วนการบังคับสิทธิ์จริงอยู่ที่ฝั่งบริการเสมอ
    access: {
      principal,
      label: ROLE_LABEL[principal],
      canEdit: can(principal, 'ropa.edit.own_dept'),
      capabilities: MATRIX[principal],
    },
  })
}
