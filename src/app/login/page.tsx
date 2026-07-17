'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'

function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const isError = params.get('error')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const res = await signIn('credentials', { email, password, redirect: false })
    setLoading(false)
    if (res?.ok) { router.push('/ropa'); router.refresh() }
    else setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
  }

  return (
    <div className="min-h-screen bg-[#07080f] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white text-2xl mb-4 shadow-lg shadow-cyan-500/20">
            🛡️
          </div>
          <h1 className="text-xl font-bold text-white">PDPA Manager</h1>
          <p className="text-sm text-gray-500 mt-1">R&B Food Supply Co., Ltd.</p>
        </div>

        {/* Card */}
        <div className="bg-white/5 rounded-2xl border border-white/10 p-6 backdrop-blur-sm">
          <h2 className="text-base font-semibold text-white mb-1">เข้าสู่ระบบ</h2>
          <p className="text-xs text-gray-500 mb-5">ใช้อีเมลและรหัสผ่านของ RBF</p>

          {(error || isError) && (
            <div className="mb-4 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-400">
              {error || 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่'}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">อีเมล</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yourname@rbfoods.com"
                required
                className="w-full px-3 py-2.5 text-sm text-white bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 placeholder:text-gray-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">รหัสผ่าน</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full px-3 py-2.5 text-sm text-white bg-white/5 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 placeholder:text-gray-600"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-sm font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 rounded-xl hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 transition-all shadow-lg shadow-amber-500/20"
            >
              {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-gray-600 mt-4">ระบบนี้ใช้งานเฉพาะเจ้าหน้าที่ RBF ที่ได้รับอนุญาต</p>
        <p className="text-center text-xs text-gray-700 mt-1">ลืมรหัสผ่าน: ติดต่อ support@b-tctraining.com</p>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>
}
