import Image from 'next/image'
import Link from 'next/link'
import type { Metadata } from 'next'
import { ROPA_DB, countSensitive } from '@/lib/ropa-db'
import { DATA_SUBJECT_RIGHTS, LAW_BASIS } from '@/lib/law-basis'
import LandingDashboard, { type DeptRow } from './LandingDashboard'

export const metadata: Metadata = {
  title: 'R&B Food Supply — ศูนย์ข้อมูลส่วนบุคคล',
  description: 'ตรวจสอบสิทธิ์และข้อมูลส่วนบุคคลของคุณ ตาม พ.ร.บ. PDPA 2562',
}

const SUBJECT_TYPES = [
  { id: 'employee',     label: 'พนักงาน / แรงงาน',      desc: 'Employees & Outsource' },
  { id: 'customer',     label: 'ลูกค้า',                 desc: 'Customers' },
  { id: 'supplier',     label: 'คู่ค้า / ซัพพลายเออร์', desc: 'Suppliers & Partners' },
  { id: 'applicant',    label: 'ผู้สมัครงาน',            desc: 'Job Applicants' },
  { id: 'shareholder',  label: 'ผู้ถือหุ้น / กรรมการ',  desc: 'Shareholders & Directors' },
  { id: 'visitor',      label: 'บุคคลภายนอก',            desc: 'Visitors & Public' },
]

const RIGHTS = DATA_SUBJECT_RIGHTS.map(r => ({ law: r.law, title: r.short }))

export default function LandingPage() {
  const total = ROPA_DB.total
  const deptCount = ROPA_DB.departments.length
  const depts = [...ROPA_DB.departments].sort((a, b) => b.count - a.count)
  const sensitiveTotal = ROPA_DB.departments.reduce((n, d) => n + countSensitive(d), 0)
  const basisCount = new Set(
    ROPA_DB.departments.flatMap(d => d.activities.map(a => a.lawSection)).filter(Boolean)
  ).size

  // ── เตรียมข้อมูลสำหรับแดชบอร์ด — สรุปรายแผนกพร้อมแยกตามฐานกฎหมาย ──
  const dashboardDepts: DeptRow[] = ROPA_DB.departments.map(d => {
    const bases: Record<string, number> = {}
    for (const a of d.activities) {
      const b = (a.lawSection || '').trim()
      if (b) bases[b] = (bases[b] ?? 0) + 1
    }
    return { dept: d.dept, count: d.count, sensitive: countSensitive(d), bases }
  })

  // เรียงฐานกฎหมายตามลำดับมาตรา เพื่อให้สีและลำดับคงที่ทุกครั้ง
  const basisOrder = Object.keys(LAW_BASIS).filter(b =>
    dashboardDepts.some(d => (d.bases[b] ?? 0) > 0))

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)', color: 'var(--text)' }}>

      {/* ── Navbar ─────────────────────────────────────────────── */}
      <nav style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-5xl mx-auto px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Image
              src="/rbf-logo.png"
              alt="R&B Food Supply"
              width={100}
              height={38}
              style={{ objectFit: 'contain', objectPosition: 'left' }}
            />
            <span
              style={{
                borderLeft: '1px solid var(--border)',
                paddingLeft: '16px',
                fontSize: '0.6875rem',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'var(--text-faint)',
              }}
            >
              ศูนย์ข้อมูลส่วนบุคคล
            </span>
          </div>
          <Link
            href="/login"
            style={{
              fontSize: '0.6875rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'var(--text-muted)',
              border: '1px solid var(--border)',
              padding: '7px 16px',
            }}
          >
            เข้าสู่ระบบ →
          </Link>
        </div>
      </nav>

      {/* ── Hero ──────────────────────────────────────────────── */}
      <div className="max-w-5xl mx-auto px-8">
        <div className="grid grid-cols-2 gap-16 py-16" style={{ borderBottom: '1px solid var(--border)' }}>

          {/* Left: heading */}
          <div>
            <p
              style={{
                fontSize: '0.625rem',
                fontWeight: 700,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: 'var(--text-faint)',
                marginBottom: '20px',
              }}
            >
              พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
            </p>
            <h1
              style={{
                fontSize: '3.25rem',
                fontWeight: 800,
                letterSpacing: '-0.045em',
                lineHeight: 1.0,
                color: 'var(--text)',
                marginBottom: '20px',
              }}
            >
              ตรวจสอบ<br />
              <span style={{ color: 'var(--accent)' }}>สิทธิ์</span>ข้อมูล<br />
              ของคุณ
            </h1>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', lineHeight: 1.7, maxWidth: '360px' }}>
              R&B Food Supply เปิดเผยว่าเก็บข้อมูลอะไร เพื่ออะไร และคุณมีสิทธิ์อะไรบ้าง
              ตาม ม.23 พ.ร.บ. PDPA 2562 — โดยไม่ต้องลงทะเบียน
            </p>
          </div>

          {/* Right: subject selector form */}
          <div>
            <p
              style={{
                fontSize: '0.625rem',
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'var(--text-faint)',
                marginBottom: '16px',
              }}
            >
              คุณเป็นใครกับเรา?
            </p>

            {/* Form — native GET, no JS needed */}
            <form action="/public/privacy-notice" method="GET">
              <div style={{ position: 'relative', marginBottom: '12px' }}>
                <select
                  name="subject"
                  defaultValue="employee"
                  style={{
                    width: '100%',
                    appearance: 'none',
                    padding: '14px 44px 14px 16px',
                    fontSize: '0.875rem',
                    fontWeight: 500,
                    color: 'var(--text)',
                    background: 'var(--bg)',
                    border: '1px solid var(--border-mid)',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {SUBJECT_TYPES.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.label} — {s.desc}
                    </option>
                  ))}
                </select>
                {/* Arrow indicator */}
                <div
                  style={{
                    position: 'absolute',
                    right: '14px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                    color: 'var(--text-faint)',
                    fontSize: '10px',
                  }}
                >
                  ▼
                </div>
              </div>

              <button
                type="submit"
                style={{
                  width: '100%',
                  padding: '13px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  background: 'var(--text)',
                  color: 'var(--bg)',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                ดูนโยบายความเป็นส่วนตัวของฉัน →
              </button>
            </form>

            {/* Or browse RoPA */}
            <p style={{ fontSize: '0.6875rem', color: 'var(--text-faint)', marginTop: '12px', textAlign: 'center' }}>
              หรือ{' '}
              <a
                href="#ropa"
                style={{ color: 'var(--text-muted)', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: '3px' }}
              >
                เลื่อนลงดูทะเบียนกิจกรรมทั้งหมด (RoPA)
              </a>
            </p>
          </div>
        </div>

        {/* ── Stats row ──────────────────────────────────────────── */}
        <div className="grid grid-cols-3" style={{ borderBottom: '1px solid var(--border)' }}>
          {[
            { value: total.toLocaleString(), label: 'กิจกรรมการประมวลผล', en: 'Processing Activities' },
            { value: deptCount,              label: 'แผนก / ฝ่าย',         en: 'Departments' },
            { value: basisCount,             label: 'ฐานกฎหมาย ม.24',     en: 'Lawful Bases Used' },
          ].map((s, i) => (
            <div
              key={s.label}
              style={{
                padding: '28px 0 28px 32px',
                borderLeft: i > 0 ? '1px solid var(--border)' : 'none',
              }}
            >
              <p
                style={{
                  fontSize: '0.5625rem',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'var(--text-faint)',
                  marginBottom: '8px',
                }}
              >
                {s.label}
              </p>
              <p
                style={{
                  fontSize: '2.5rem',
                  fontWeight: 800,
                  letterSpacing: '-0.05em',
                  lineHeight: 1,
                  color: 'var(--text)',
                  fontVariantNumeric: 'tabular-nums',
                  marginBottom: '4px',
                }}
              >
                {s.value}
              </p>
              <p style={{ fontSize: '0.625rem', color: 'var(--text-faint)', letterSpacing: '0.04em' }}>{s.en}</p>
            </div>
          ))}
        </div>

        {/* ── แดชบอร์ดความโปร่งใส — ทะเบียนกิจกรรมการประมวลผล ─────── */}
        <LandingDashboard depts={dashboardDepts} basisOrder={basisOrder} />


        {/* ── Rights strip ──────────────────────────────────────── */}
        <div style={{ padding: '40px 0', borderBottom: '1px solid var(--border)' }}>
          <p
            style={{
              fontSize: '0.5625rem',
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--text-faint)',
              marginBottom: '20px',
            }}
          >
            สิทธิของเจ้าของข้อมูลที่คุณมี
          </p>
          <div className="grid grid-cols-8 gap-0" style={{ border: '1px solid var(--border)' }}>
            {RIGHTS.map((r, i) => (
              <div
                key={r.law}
                style={{
                  padding: '16px 14px',
                  borderLeft: i > 0 ? '1px solid var(--border)' : 'none',
                }}
              >
                <p
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 800,
                    fontFamily: 'monospace',
                    color: 'var(--accent)',
                    marginBottom: '4px',
                  }}
                >
                  {r.law}
                </p>
                <p style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text)' }}>{r.title}</p>
              </div>
            ))}
          </div>
          <p style={{ fontSize: '0.6875rem', color: 'var(--text-faint)', marginTop: '12px' }}>
            ติดต่อ DPO เพื่อใช้สิทธิ: <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>dpo@rbsupply.co.th</span>
          </p>
          <a href="/employee"
            style={{
              display: 'inline-block', marginTop: '10px', marginRight: '8px', padding: '8px 14px',
              fontSize: '0.75rem', fontWeight: 700,
              border: '1px solid var(--text)', background: 'var(--text)', color: 'var(--bg)',
            }}>
            พนักงาน RBF เข้าด้วยรหัสพนักงาน →
          </a>
          <a href="/objection"
            style={{
              display: 'inline-block', marginTop: '10px', padding: '8px 14px',
              fontSize: '0.75rem', fontWeight: 700,
              border: '1px solid var(--border-mid)', color: 'var(--text)',
            }}>
            คัดค้านการประมวลผลข้อมูลของฉัน (ม.32) →
          </a>
        </div>

        {/* ── Bottom nav ─────────────────────────────────────────── */}
        <div className="grid grid-cols-3" style={{ padding: '40px 0 60px 0', gap: '1px', background: 'var(--border)' }}>
          {[
            {
              label: 'บันทึกกิจกรรม (RoPA)',
              desc: 'ดูทุกกิจกรรมการประมวลผลข้อมูลส่วนบุคคล จำแนกตามแผนก/ฝ่าย',
              link: '/public/ropa',
              law: 'ม.39',
            },
            {
              label: 'Privacy Notice',
              desc: 'นโยบายความเป็นส่วนตัว — เลือกดูเฉพาะประเภทเจ้าของข้อมูลของคุณ',
              link: '/public/privacy-notice',
              law: 'ม.23',
            },
            {
              label: 'ใช้สิทธิ PDPA',
              desc: 'ยื่นคำร้องขอเข้าถึง แก้ไข ลบ หรือระงับการใช้ข้อมูล',
              link: '/login',
              law: 'ม.30–36',
            },
          ].map((item) => (
            <Link
              key={item.label}
              href={item.link}
              style={{
                display: 'block',
                padding: '24px',
                background: 'var(--bg)',
                textDecoration: 'none',
              }}
            >
              <div className="flex items-center justify-between mb-3">
                <p
                  style={{
                    fontSize: '0.5625rem',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    color: 'var(--accent)',
                    fontFamily: 'monospace',
                  }}
                >
                  {item.law}
                </p>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-faint)' }}>→</span>
              </div>
              <p
                style={{
                  fontSize: '0.9375rem',
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  color: 'var(--text)',
                  marginBottom: '8px',
                }}
              >
                {item.label}
              </p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{item.desc}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Footer ────────────────────────────────────────────── */}
      <footer style={{ borderTop: '1px solid var(--border)' }}>
        <div className="max-w-5xl mx-auto px-8 py-5 flex items-center justify-between">
          <p style={{ fontSize: '0.6875rem', color: 'var(--text-faint)' }}>
            บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
            <span style={{ margin: '0 10px', color: 'var(--border)' }}>|</span>
            DPO: โฆษิต แก้วเต่า
          </p>
          <p style={{ fontSize: '0.6875rem', fontFamily: 'monospace', color: 'var(--text-faint)' }}>
            พ.ร.บ. PDPA 2562
          </p>
        </div>
      </footer>

    </div>
  )
}
