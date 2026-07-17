import { NextRequest, NextResponse } from 'next/server'

const GAS_URL = process.env.GOOGLE_ROPA_URL ?? ''
const SECRET  = process.env.GOOGLE_ROPA_SECRET ?? ''

async function gasGet(params: Record<string, string>) {
  if (!GAS_URL) throw new Error('GOOGLE_ROPA_URL ยังไม่ได้ตั้งค่า')
  const url = new URL(GAS_URL)
  Object.entries({ ...params, secret: SECRET }).forEach(([k, v]) => url.searchParams.set(k, v))
  const res = await fetch(url.toString(), { cache: 'no-store' })
  return res.json()
}

async function gasPost(body: Record<string, unknown>) {
  if (!GAS_URL) throw new Error('GOOGLE_ROPA_URL ยังไม่ได้ตั้งค่า')
  const res = await fetch(GAS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, secret: SECRET }),
  })
  return res.json()
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const action = searchParams.get('action') ?? 'list'
    const id = searchParams.get('id')
    const data = await gasGet(id ? { action, id } : { action })
    return NextResponse.json(data)
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const data = await gasPost(body)
    return NextResponse.json(data)
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
