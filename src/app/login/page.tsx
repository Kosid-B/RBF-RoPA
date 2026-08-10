'use client'

import Image from 'next/image'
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
    <div className="min-h-screen flex" style={{ background: 'var(--bg)' }}>
      {/* Left accent strip */}
      <div className="hidden md:block w-1.5 shrink-0" style={{ background: 'var(--accent)' }} />

      {/* Content */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-xs">
          {/* Logo */}
          <div className="mb-8">
            <Image
              src="/rbf-logo.png"
              alt="R&B Food Supply"
              width={140}
              height={56}
              style={{ objectFit: 'contain', objectPosition: 'left' }}
            />
          </div>

          {/* Heading */}
          <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
            PDPA Manager
          </h1>
          <p className="text-[13px] mb-8" style={{ color: 'var(--text-muted)' }}>
            R&B Food Supply Public Company Limited
          </p>

          {/* Divider */}
          <div className="mb-6" style={{ borderTop: '1px solid var(--border)' }} />

          <h2 className="text-[13px] font-semibold mb-5 uppercase tracking-[0.08em]" style={{ color: 'var(--text-muted)' }}>
            เข้าสู่ระบบ
          </h2>

          {(error || isError) && (
            <div
              className="mb-5 px-3 py-2.5 text-[12px]"
              style={{ background: 'var(--accent-bg)', borderLeft: '2px solid var(--accent)', color: 'var(--accent)' }}
            >
              {error || 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่'}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-medium tracking-wide uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
                อีเมล
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="yourname@rbfoods.com"
                required
                className="w-full px-3 py-2.5 text-[13px] outline-none transition-colors"
                style={{
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--text)',
                }}
                onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border)'}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium tracking-wide uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
                รหัสผ่าน
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full px-3 py-2.5 text-[13px] outline-none transition-colors"
                style={{
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--text)',
                }}
                onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent)'}
                onBlur={(e) => e.currentTarget.style.borderColor = 'var(--border)'}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 text-[13px] font-bold transition-opacity disabled:opacity-40"
              style={{ background: 'var(--text)', color: 'var(--bg)' }}
            >
              {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>

          <div className="mt-8" style={{ borderTop: '1px solid var(--border)' }} />
          <p className="text-[11px] mt-4" style={{ color: 'var(--text-faint)' }}>
            พนักงานใหม่?{' '}
            <a href="/register" style={{ color: 'var(--text-muted)', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: '3px' }}>
              ลงทะเบียนด้วยอีเมลบริษัท
            </a>
          </p>
          <p className="text-[11px] mt-1.5" style={{ color: 'var(--text-faint)' }}>
            ลืมรหัสผ่านติดต่อ DPO · support@b-tctraining.com
          </p>
        </div>
      </div>

      {/* Right: law reference panel */}
      <div
        className="hidden lg:flex w-72 flex-col justify-end p-10"
        style={{ background: 'var(--bg-subtle)', borderLeft: '1px solid var(--border)' }}
      >
        <p className="text-[10px] font-medium tracking-[0.12em] uppercase mb-4" style={{ color: 'var(--text-faint)' }}>
          ฐานกฎหมาย
        </p>
        {[
          ['พ.ร.บ. PDPA 2562', 'มาตรา 19, 23, 24, 26, 39'],
          ['ประกาศ PDPC', '16 กรกฎาคม 2569'],
          ['มาตรฐาน TDPG', '3.0 C5'],
        ].map(([law, ref]) => (
          <div key={law} className="mb-5">
            <p className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>{law}</p>
            <p className="text-[11px] mt-0.5 font-mono" style={{ color: 'var(--text-muted)' }}>{ref}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>
}
