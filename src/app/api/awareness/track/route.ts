import { NextResponse } from 'next/server'
import { verifyToken } from '@/lib/employee-store'
import { trackProgress } from '@/lib/awareness-store'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function POST(req: Request) {
  let body: { token?: string; deltaSeconds?: number; scroll?: number; acknowledge?: boolean }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const idHash = verifyToken(body.token ?? '')
  if (!idHash) {
    return NextResponse.json({ ok: false, error: 'เซสชันหมดอายุ กรุณายืนยันตัวตนใหม่' }, { status: 401 })
  }

  const rec = await trackProgress(
    idHash,
    body.deltaSeconds ?? 0,
    body.scroll ?? 0,
    body.acknowledge === true,
  )
  if (!rec) return NextResponse.json({ ok: false }, { status: 404 })

  return NextResponse.json({
    ok: true,
    activeSeconds: rec.activeSeconds,
    maxScroll: rec.maxScroll,
    acknowledgedAt: rec.acknowledgedAt,
  })
}
