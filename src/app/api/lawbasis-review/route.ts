import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getDecisions, setDecision, type Verdict } from '@/lib/review-store'
import changes from '@/data/lawbasis-changes.json'
import { audit, maskIp } from '@/lib/audit'

// ต้องบังคับ dynamic — มิฉะนั้น Next.js จะ prerender GET เป็น static
// ทำให้ผลลัพธ์ถูกแคชและเข้าถึงได้โดยไม่ผ่านการตรวจสอบสิทธิ
export const dynamic = 'force-dynamic'
export const revalidate = 0

const VERDICTS: Verdict[] = ['approved', 'reverted', 'pending']

async function requireDpo() {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role
  if (role !== 'admin' && role !== 'dpo') return null
  return session
}

export async function GET() {
  if (!(await requireDpo())) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }
  const decisions = await getDecisions()
  return NextResponse.json({ items: changes, decisions })
}

export async function POST(req: Request) {
  const session = await requireDpo()
  if (!session) {
    return NextResponse.json({ error: 'ต้องเป็น DPO หรือ Admin เท่านั้น' }, { status: 403 })
  }

  const { id, verdict, note } = (await req.json()) as
    { id?: string; verdict?: Verdict; note?: string }

  if (!id || !verdict || !VERDICTS.includes(verdict)) {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }
  if (!changes.some(c => c.id === id)) {
    return NextResponse.json({ error: 'ไม่พบรายการนี้' }, { status: 404 })
  }

  const decision = await setDecision(
    id, verdict, note ?? '',
    session.user?.email ?? 'unknown',
  )
  if (!decision) {
    return NextResponse.json({ error: 'ระบบบันทึกยังไม่พร้อมใช้งาน' }, { status: 503 })
  }
  await audit({
    actor: session.user?.email ?? 'unknown',
    action: 'lawbasis.review',
    target: id,
    detail: verdict,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({ ok: true, decision })
}
