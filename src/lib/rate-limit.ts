import 'server-only'
import { getRedisClient } from './user-store'

/**
 * จำกัดจำนวนครั้งของการยืนยันตัวตนต่อหนึ่งหมายเลขไอพี
 *
 * จำเป็นเพราะรหัสพนักงานเป็นตัวเลขเรียงลำดับที่คาดเดาได้
 * หากไม่จำกัด ผู้ไม่หวังดีสามารถไล่สุ่มรหัสจนพบรหัสที่ใช้ได้
 * แล้วเข้าถึงและแก้ไขทะเบียนบันทึกรายการประมวลผลได้
 *
 * Key: rl:<bucket>:<ip> — ตัวนับที่หมดอายุเอง
 */

export interface RateResult {
  ok: boolean
  remaining: number
  retryAfterSec: number
}

export async function rateLimit(
  bucket: string,
  ip: string | undefined,
  limit: number,
  windowSec: number,
): Promise<RateResult> {
  const redis = getRedisClient()
  // ถ้าระบบนับไม่พร้อม ให้ผ่านไปก่อน มิฉะนั้นพนักงานจะใช้งานไม่ได้เลยเมื่อ Redis ล่ม
  if (!redis || !ip) return { ok: true, remaining: limit, retryAfterSec: 0 }

  const key = `rl:${bucket}:${ip}`
  try {
    const n = await redis.incr(key)
    if (n === 1) await redis.expire(key, windowSec)
    if (n > limit) {
      const ttl = await redis.ttl(key)
      return { ok: false, remaining: 0, retryAfterSec: ttl > 0 ? ttl : windowSec }
    }
    return { ok: true, remaining: limit - n, retryAfterSec: 0 }
  } catch (e) {
    console.error('[rate-limit]', (e as Error).message)
    return { ok: true, remaining: limit, retryAfterSec: 0 }
  }
}

/** ล้างตัวนับเมื่อยืนยันสำเร็จ เพื่อไม่ให้ผู้ใช้ที่ถูกต้องถูกจำกัดโดยไม่จำเป็น */
export async function clearRateLimit(bucket: string, ip: string | undefined): Promise<void> {
  const redis = getRedisClient()
  if (!redis || !ip) return
  try { await redis.del(`rl:${bucket}:${ip}`) } catch { /* ไม่กระทบการทำงานหลัก */ }
}
