/**
 * RBF PDPA System — ผู้ใช้งานและสิทธิ์
 * อีเมลที่ใช้ใน RBF เป็น username / password hash ด้วย bcrypt
 * Admin เพิ่ม user ใหม่ที่นี่ แล้ว deploy ใหม่
 */

export type UserRole = 'admin' | 'dpo' | 'dept_head' | 'viewer'

export interface RbfUser {
  id: string
  email: string
  name: string
  dept: string
  role: UserRole
  passwordHash: string  // bcrypt hash
}

// ---- ตารางผู้ใช้ RBF ----
// passwordHash สร้างได้ที่ /api/auth/hash?pw=รหัสผ่าน (admin เท่านั้น)
export const RBF_USERS: RbfUser[] = [
  {
    id: 'u001',
    email: 'support@b-tctraining.com',
    name: 'โฆษิต แก้วเต่า',
    dept: 'DPO',
    role: 'admin',
    // Default password: RBF@2568 — เปลี่ยนหลัง login ครั้งแรก
    passwordHash: '$2b$10$m6YefrbzwGIxYWS1WpbnU.V.tZBu3vxoeLIkB7fwYQdwL/9BYmr7y',
  },
]

export function findUserByEmail(email: string): RbfUser | undefined {
  return RBF_USERS.find((u) => u.email.toLowerCase() === email.toLowerCase())
}

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin / DPO',
  dpo: 'DPO',
  dept_head: 'หัวหน้าแผนก',
  viewer: 'ผู้ดู',
}
