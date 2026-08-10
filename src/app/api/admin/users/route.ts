import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { listUsers, setUserRole, deleteUser } from '@/lib/user-store'
import type { UserRole } from '@/lib/users'
import { audit, maskIp } from '@/lib/audit'

// ต้องบังคับ dynamic เพื่อไม่ให้ Next.js prerender GET เป็น static
// ซึ่งจะข้ามการตรวจสอบสิทธิ
export const dynamic = 'force-dynamic'
export const revalidate = 0

const ROLES: UserRole[] = ['admin', 'dpo', 'dept_head', 'viewer']

/** ต้องเป็น admin เท่านั้น */
async function requireAdmin() {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role
  if (role !== 'admin') return null
  return session
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 })
  }
  const users = await listUsers()
  return NextResponse.json({
    users: users
      .map(({ passwordHash: _ph, ...u }) => u)
      .sort((a, b) => a.email.localeCompare(b.email)),
  })
}

export async function PATCH(req: Request) {
  const session = await requireAdmin()
  if (!session) {
    return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 })
  }
  const { email, role } = (await req.json()) as { email?: string; role?: UserRole }
  if (!email || !role || !ROLES.includes(role)) {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }
  const ok = await setUserRole(email, role)
  if (!ok) return NextResponse.json({ error: 'ไม่พบผู้ใช้' }, { status: 404 })

  await audit({
    actor: session.user?.email ?? 'unknown',
    action: 'user.role_change',
    target: email,
    detail: `→ ${role}`,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })
  return NextResponse.json({ ok: true, email, role })
}

export async function DELETE(req: Request) {
  const session = await requireAdmin()
  if (!session) {
    return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 })
  }
  const { email } = (await req.json()) as { email?: string }
  if (!email) return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 })
  if (email.toLowerCase() === session.user?.email?.toLowerCase()) {
    return NextResponse.json({ error: 'ลบบัญชีตัวเองไม่ได้' }, { status: 400 })
  }
  const ok = await deleteUser(email)
  if (!ok) return NextResponse.json({ error: 'ไม่พบผู้ใช้' }, { status: 404 })

  await audit({
    actor: session.user?.email ?? 'unknown',
    action: 'user.delete',
    target: email,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })
  return NextResponse.json({ ok: true, email })
}
