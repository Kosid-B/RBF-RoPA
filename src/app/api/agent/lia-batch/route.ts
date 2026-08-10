import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { maskIp } from '@/lib/audit'
import { assessActivity } from '@/lib/lia-engine'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

/**
 * จำนวนกิจกรรมสูงสุดต่อการเรียกหนึ่งครั้ง
 * การประเมินหนึ่งรายการใช้เวลาราว 15 วินาที และฟังก์ชันมีเพดาน 60 วินาที
 * จึงประเมินพร้อมกันได้ครั้งละไม่เกินสี่รายการ ส่วนที่เหลือให้ฝั่งหน้าจอทยอยเรียก
 * วิธีนี้ทำให้ประเมินครบ 107 รายการได้โดยไม่ชนเพดานเวลาของฟังก์ชัน
 */
const MAX_PER_CALL = 4

export async function POST(req: Request) {
  try {
    const s = await getServerSession(authOptions)
    const role = (s?.user as { role?: string } | undefined)?.role
    if (!s?.user) {
      return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 })
    }
    // การประเมินเป็นชุดกระทบทั้งองค์กร จึงจำกัดไว้ที่ DPO เท่านั้น
    if (!['admin', 'dpo'].includes(role ?? '')) {
      return NextResponse.json({ error: 'การประเมินเป็นชุดทำได้เฉพาะ DPO หรือ Admin' }, { status: 403 })
    }

    const body = (await req.json()) as { ids?: string[] }
    const ids = (body.ids ?? []).filter(Boolean)
    if (!ids.length) {
      return NextResponse.json({ error: 'ไม่ได้ระบุกิจกรรมที่ต้องการประเมิน' }, { status: 400 })
    }
    if (ids.length > MAX_PER_CALL) {
      return NextResponse.json(
        { error: `ประเมินได้ครั้งละไม่เกิน ${MAX_PER_CALL} รายการ` }, { status: 400 })
    }

    const actor = s.user?.email ?? 'unknown'
    const ip = maskIp(req.headers.get('x-forwarded-for'))

    /**
     * ลองใหม่หนึ่งครั้งเมื่อรายการใดล้มเหลว
     * การเรียกครั้งแรกหลังฟังก์ชันตื่นจากพักเคยล้มเหลวทันทีโดยไม่ทันเรียกโมเดล
     * ซึ่งเป็นความผิดพลาดชั่วคราว หากไม่ลองใหม่ ผู้ใช้จะต้องไล่สั่งซ้ำเองทีละรายการ
     * ระหว่างประเมินทั้งชุด 107 รายการ
     */
    async function assessWithRetry(id: string) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const r = await assessActivity(id, undefined, actor, ip)
          if (r.ok) return { id, ok: true as const, record: r.stored }
          // ข้อผิดพลาดเชิงเนื้อหา เช่น ไม่พบกิจกรรม ลองใหม่ก็ไม่ช่วย
          if (r.status === 404 || r.status === 400) return { id, ok: false as const, error: r.error }
          if (attempt === 2) return { id, ok: false as const, error: r.error }
        } catch (e) {
          if (attempt === 2) return { id, ok: false as const, error: (e as Error).message }
        }
      }
      return { id, ok: false as const, error: 'ประเมินไม่สำเร็จ' }
    }

    // รายการที่พลาดต้องไม่ทำให้ทั้งชุดล้ม ฝั่งหน้าจอจะสั่งประเมินซ้ำเฉพาะรายการนั้น
    const settled = await Promise.all(ids.map(assessWithRetry))

    return NextResponse.json({
      ok: true,
      results: settled,
      done: settled.filter(r => r.ok).length,
      failed: settled.filter(r => !r.ok).length,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[lia-batch]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
