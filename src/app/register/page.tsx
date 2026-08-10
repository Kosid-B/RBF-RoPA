'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'

const DEPTS = [
  'HR', 'บัญชี', 'จัดซื้อ', 'IT', 'QA', 'ความปลอดภัย', 'สิ่งแวดล้อม',
  'แรงงานสัมพันธ์', 'Organization development', 'เลขานุการบริษัท',
  'ขาย Retail Online', 'Regulatory', 'คลังสินค้า', 'ผลิต', 'วิศวกรรม', 'อื่นๆ',
]

const ALLOWED = ['@rbfoods.com', '@rbsupply.co.th', '@b-tctraining.com']

export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', dept: 'HR', password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const domainOk = ALLOWED.some(d => form.email.toLowerCase().endsWith(d))
  const pwOk = form.password.length >= 8
  const matchOk = form.password === form.confirm && form.confirm.length > 0
  const canSubmit = form.name && domainOk && pwOk && matchOk && !loading

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name,
        email: form.email,
        dept: form.dept,
        password: form.password,
      }),
    })
    const data = await res.json()

    if (!res.ok) {
      setError(data.error ?? 'ลงทะเบียนไม่สำเร็จ')
      setLoading(false)
      return
    }

    // Auto sign-in after registration
    const signInRes = await signIn('credentials', {
      email: form.email,
      password: form.password,
      redirect: false,
    })
    setLoading(false)

    if (signInRes?.ok) {
      router.push('/ropa')
      router.refresh()
    } else {
      router.push('/login')
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg)' }}>

      {/* Left accent strip */}
      <div className="hidden md:block w-1.5 shrink-0" style={{ background: 'var(--accent)' }} />

      {/* Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-sm">

          <div className="mb-8">
            <Image
              src="/rbf-logo.png"
              alt="R&B Food Supply"
              width={140}
              height={56}
              style={{ objectFit: 'contain', objectPosition: 'left' }}
            />
          </div>

          <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
            ลงทะเบียนพนักงาน
          </h1>
          <p className="text-[13px] mb-8" style={{ color: 'var(--text-muted)' }}>
            ตั้งรหัสผ่านครั้งแรกเพื่อเข้าใช้ PDPA Manager
          </p>

          <div className="mb-6" style={{ borderTop: '1px solid var(--border)' }} />

          {error && (
            <div
              className="mb-5 px-3 py-2.5 text-[12px]"
              style={{ background: 'var(--accent-bg)', borderLeft: '2px solid var(--accent)', color: 'var(--accent)' }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">

            <Field label="ชื่อ-นามสกุล">
              <input
                type="text"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="สมชาย ใจดี"
                required
                className="sw-input"
              />
            </Field>

            <Field
              label="อีเมลบริษัท"
              hint={form.email && !domainOk ? `ต้องเป็น ${ALLOWED.join(' หรือ ')}` : undefined}
              hintError
            >
              <input
                type="email"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="yourname@rbfoods.com"
                required
                className="sw-input"
                style={form.email && !domainOk ? { borderColor: 'var(--accent)' } : undefined}
              />
            </Field>

            <Field label="แผนก / ฝ่าย">
              <div style={{ position: 'relative' }}>
                <select
                  value={form.dept}
                  onChange={e => setForm({ ...form, dept: e.target.value })}
                  className="sw-input"
                  style={{ appearance: 'none', paddingRight: '40px', cursor: 'pointer' }}
                >
                  {DEPTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <span
                  style={{
                    position: 'absolute', right: '14px', top: '50%',
                    transform: 'translateY(-50%)', pointerEvents: 'none',
                    fontSize: '9px', color: 'var(--text-faint)',
                  }}
                >
                  ▼
                </span>
              </div>
            </Field>

            <Field
              label="ตั้งรหัสผ่าน"
              hint={form.password && !pwOk ? 'อย่างน้อย 8 ตัวอักษร' : undefined}
              hintError
            >
              <input
                type="password"
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                required
                className="sw-input"
              />
            </Field>

            <Field
              label="ยืนยันรหัสผ่าน"
              hint={form.confirm && !matchOk ? 'รหัสผ่านไม่ตรงกัน' : undefined}
              hintError
            >
              <input
                type="password"
                value={form.confirm}
                onChange={e => setForm({ ...form, confirm: e.target.value })}
                placeholder="••••••••"
                required
                className="sw-input"
                style={form.confirm && !matchOk ? { borderColor: 'var(--accent)' } : undefined}
              />
            </Field>

            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full py-2.5 text-[13px] font-bold transition-opacity disabled:opacity-30"
              style={{ background: 'var(--text)', color: 'var(--bg)' }}
            >
              {loading ? 'กำลังลงทะเบียน...' : 'ลงทะเบียนและเข้าสู่ระบบ'}
            </button>
          </form>

          <div className="mt-8" style={{ borderTop: '1px solid var(--border)' }} />
          <p className="text-[11px] mt-4" style={{ color: 'var(--text-faint)' }}>
            มีบัญชีแล้ว?{' '}
            <Link href="/login" style={{ color: 'var(--text-muted)', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: '3px' }}>
              เข้าสู่ระบบ
            </Link>
          </p>
        </div>
      </div>

      {/* Right info panel */}
      <div
        className="hidden lg:flex w-72 flex-col justify-end p-10"
        style={{ background: 'var(--bg-subtle)', borderLeft: '1px solid var(--border)' }}
      >
        <p className="text-[10px] font-bold tracking-[0.12em] uppercase mb-5" style={{ color: 'var(--text-faint)' }}>
          เงื่อนไขการลงทะเบียน
        </p>
        {[
          ['อีเมลบริษัทเท่านั้น', ALLOWED.join('\n')],
          ['รหัสผ่าน', 'อย่างน้อย 8 ตัวอักษร'],
          ['สิทธิ์เริ่มต้น', 'Viewer — DPO ปรับสิทธิ์ภายหลัง'],
        ].map(([title, detail]) => (
          <div key={title} className="mb-5">
            <p className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>{title}</p>
            <p className="text-[11px] mt-0.5 font-mono whitespace-pre-line" style={{ color: 'var(--text-muted)' }}>
              {detail}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

function Field({
  label, hint, hintError, children,
}: {
  label: string
  hint?: string
  hintError?: boolean
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="block text-[11px] font-medium tracking-wide uppercase mb-1.5" style={{ color: 'var(--text-muted)' }}>
        {label}
      </label>
      {children}
      {hint && (
        <p className="text-[10px] mt-1" style={{ color: hintError ? 'var(--accent)' : 'var(--text-faint)' }}>
          {hint}
        </p>
      )}
    </div>
  )
}
