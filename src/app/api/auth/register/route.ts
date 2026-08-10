import { NextResponse } from 'next/server'
import { createUser, isAllowedDomain, isRedisConfigured, ALLOWED_DOMAINS } from '@/lib/user-store'
import { audit, maskIp } from '@/lib/audit'

export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json({
    ready: isRedisConfigured(),
    allowedDomains: ALLOWED_DOMAINS,
  })
}

export async function POST(req: Request) {
  let body: { email?: string; name?: string; dept?: string; password?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'รูปแบบข้อมูลไม่ถูกต้อง' }, { status: 400 })
  }

  const { email, name, dept, password } = body

  if (!email || !name || !dept || !password) {
    return NextResponse.json({ error: 'กรุณากรอกข้อมูลให้ครบทุกช่อง' }, { status: 400 })
  }
  if (!isAllowedDomain(email)) {
    return NextResponse.json(
      { error: `อนุญาตเฉพาะอีเมลบริษัท: ${ALLOWED_DOMAINS.map(d => '@' + d).join(', ')}` },
      { status: 403 }
    )
  }

  const result = await createUser({ email, name, dept, password })
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 })
  }

  await audit({
    actor: result.user.email,
    action: 'auth.register',
    target: result.user.email,
    detail: `แผนก ${result.user.dept} · สิทธิ์ ${result.user.role}`,
    ip: maskIp(req.headers.get('x-forwarded-for')),
  })

  return NextResponse.json({
    ok: true,
    user: { email: result.user.email, name: result.user.name, dept: result.user.dept },
  })
}
