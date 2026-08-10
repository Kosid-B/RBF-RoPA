import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { importRoster, rosterSize, clearRoster, type RosterRow } from '@/lib/employee-store'
import { listAwareness } from '@/lib/awareness-store'
import { audit, maskIp } from '@/lib/audit'

export const dynamic = 'force-dynamic'
export const revalidate = 0

async function requireDpo() {
  const s = await getServerSession(authOptions)
  const role = (s?.user as { role?: string } | undefined)?.role
  return role === 'admin' || role === 'dpo' ? s : null
}

export async function GET() {
  if (!(await requireDpo())) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }
  return NextResponse.json({
    rosterSize: await rosterSize(),
    records: await listAwareness(),
  })
}

/** นำเข้าทะเบียนพนักงาน — รับ CSV (identifier,name,dept) หรือ JSON array */
export async function POST(req: Request) {
  const session = await requireDpo()
  if (!session) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const { csv, replace } = (await req.json()) as { csv?: string; replace?: boolean }
  if (!csv?.trim()) {
    return NextResponse.json({ error: 'กรุณาวางข้อมูลทะเบียนพนักงาน' }, { status: 400 })
  }

  const lines = csv.trim().split(/\r?\n/).filter(l => l.trim())
  // ข้ามบรรทัดหัวตารางหากมี
  const start = /identifier|อีเมล|เบอร์/i.test(lines[0]) ? 1 : 0

  const rows: RosterRow[] = lines.slice(start).map(l => {
    const [identifier = '', name = '', dept = ''] = l.split(',').map(x => x.trim())
    return { identifier, name, dept }
  })

  if (replace) await clearRoster()
  const { added, invalid } = await importRoster(rows)

  await audit({
    actor: session.user?.email ?? 'unknown',
    action: 'roster.import',
    target: `${added} รายการ`,
    detail: replace ? 'แทนที่ทะเบียนเดิม' : 'เพิ่มเข้าทะเบียนเดิม',
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({ ok: true, added, invalid, rosterSize: await rosterSize() })
}
