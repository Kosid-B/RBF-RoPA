import 'server-only'
import Redis from 'ioredis'
import bcrypt from 'bcryptjs'
import { findUserByEmail as findSeedUser, type UserRole } from './users'

/**
 * User store — Upstash Redis
 * ────────────────────────────────────────────────────────────────
 * พนักงานลงทะเบียนเองด้วยอีเมลบริษัท + ตั้งรหัสผ่านครั้งแรก
 * Key: user:<email lowercase>  →  StoredUser (JSON)
 *
 * Fallback: ถ้ายังไม่ได้ provision Redis จะใช้ RBF_USERS ใน users.ts
 */

// โดเมนอีเมลที่อนุญาตให้ลงทะเบียน
export const ALLOWED_DOMAINS = ['rbfoods.com', 'rbsupply.co.th', 'b-tctraining.com'] as const

export interface StoredUser {
  id: string
  email: string
  name: string
  dept: string
  role: UserRole
  passwordHash: string
  createdAt: string
}

/**
 * เชื่อมต่อ Redis ผ่าน TCP (Redis Cloud / Vercel Marketplace) ด้วย REDIS_URL
 * ใช้ singleton เพื่อไม่ให้เปิด connection ใหม่ทุก invocation ของ serverless
 */
let _redis: Redis | null = null
function getRedis(): Redis | null {
  if (_redis) return _redis

  const url = process.env.REDIS_URL?.trim() || process.env.KV_URL?.trim()
  if (!url) return null

  _redis = new Redis(url, {
    maxRetriesPerRequest: 2,
    connectTimeout: 8000,
    enableOfflineQueue: true,
    lazyConnect: false,
  })
  _redis.on('error', (e) => console.error('[redis]', e.message))
  return _redis
}

export function isRedisConfigured(): boolean {
  return getRedis() !== null
}

/** ให้โมดูลอื่นใช้ connection เดียวกัน (เช่น review-store) */
export function getRedisClient(): Redis | null {
  return getRedis()
}

export function isAllowedDomain(email: string): boolean {
  const domain = email.toLowerCase().split('@')[1]
  return !!domain && (ALLOWED_DOMAINS as readonly string[]).includes(domain)
}

function key(email: string) {
  return `user:${email.toLowerCase().trim()}`
}

async function readUser(redis: Redis, email: string): Promise<StoredUser | null> {
  const raw = await redis.get(key(email))
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredUser
  } catch {
    return null
  }
}

export async function getUser(email: string): Promise<StoredUser | null> {
  const redis = getRedis()
  if (redis) {
    try {
      const stored = await readUser(redis, email)
      if (stored) return stored
    } catch (e) {
      // Redis ล่ม → ยังให้บัญชี seed (DPO) เข้าระบบได้
      console.error('[user-store] getUser', (e as Error).message)
    }
  }
  // Fallback → seed users (DPO/Admin ที่ hardcode ไว้)
  const seed = findSeedUser(email)
  if (!seed) return null
  return {
    id: seed.id,
    email: seed.email,
    name: seed.name,
    dept: seed.dept,
    role: seed.role,
    passwordHash: seed.passwordHash,
    createdAt: '2569-01-01T00:00:00.000Z',
  }
}

export async function userExists(email: string): Promise<boolean> {
  return (await getUser(email)) !== null
}

export async function createUser(input: {
  email: string
  name: string
  dept: string
  password: string
}): Promise<{ ok: true; user: StoredUser } | { ok: false; error: string }> {
  const email = input.email.toLowerCase().trim()

  if (!isAllowedDomain(email)) {
    return { ok: false, error: `อนุญาตเฉพาะอีเมลบริษัท: ${ALLOWED_DOMAINS.map(d => '@' + d).join(', ')}` }
  }
  if (input.password.length < 8) {
    return { ok: false, error: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร' }
  }
  if (await userExists(email)) {
    return { ok: false, error: 'อีเมลนี้ลงทะเบียนแล้ว — กรุณาเข้าสู่ระบบ' }
  }

  const redis = getRedis()
  if (!redis) {
    return { ok: false, error: 'ระบบลงทะเบียนยังไม่พร้อมใช้งาน กรุณาติดต่อ DPO' }
  }

  const user: StoredUser = {
    id: `u${Date.now().toString(36)}`,
    email,
    name: input.name.trim(),
    dept: input.dept.trim(),
    role: 'viewer',
    passwordHash: await bcrypt.hash(input.password, 10),
    createdAt: new Date().toISOString(),
  }

  try {
    await redis.set(key(email), JSON.stringify(user))
    await redis.sadd('users:all', email)
  } catch (e) {
    console.error('[user-store] createUser', (e as Error).message)
    return { ok: false, error: 'ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่หรือติดต่อ DPO' }
  }

  return { ok: true, user }
}

export async function verifyPassword(email: string, password: string): Promise<StoredUser | null> {
  const user = await getUser(email)
  if (!user) return null
  const ok = await bcrypt.compare(password, user.passwordHash)
  return ok ? user : null
}

export async function listUsers(): Promise<StoredUser[]> {
  const redis = getRedis()
  if (!redis) return []
  const emails = await redis.smembers('users:all')
  if (!emails.length) return []
  const users = await Promise.all(emails.map(e => readUser(redis, e)))
  return users.filter((u): u is StoredUser => u !== null)
}

export async function deleteUser(email: string): Promise<boolean> {
  const redis = getRedis()
  if (!redis) return false
  const k = key(email)
  const removed = await redis.del(k)
  await redis.srem('users:all', email.toLowerCase().trim())
  return removed > 0
}

export async function setUserRole(email: string, role: UserRole): Promise<boolean> {
  const redis = getRedis()
  if (!redis) return false
  const user = await readUser(redis, email)
  if (!user) return false
  await redis.set(key(email), JSON.stringify({ ...user, role }))
  return true
}
