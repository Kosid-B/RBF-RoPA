'use client'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'

/**
 * เมนูจัดเป็นหมวดตามวงจรงานคุ้มครองข้อมูล
 * บันทึกกิจกรรม → ฐานกฎหมาย → สิทธิเจ้าของข้อมูล → ความเสี่ยงและมาตรการ → ตรวจสอบ
 */
const nav = [
  {
    group: 'บันทึกกิจกรรม',
    items: [
      { href: '/ropa',           label: 'RoPA',              tag: 'ม.39' },
      { href: '/ropa-edits',     label: 'การแก้ไขโดยแผนก',   tag: 'ม.39' },
      { href: '/scanner',        label: 'OCR Scanner',       tag: null },
      { href: '/assess',         label: 'ประเมินจากเอกสาร',  tag: 'AI' },
      { href: '/privacy-notice', label: 'Privacy Notice',    tag: 'ม.23' },
    ],
  },
  {
    group: 'ฐานกฎหมาย',
    items: [
      { href: '/lawbasis-review', label: 'ทบทวนฐานกฎหมาย',   tag: 'ม.24' },
      { href: '/lia',            label: 'ทะเบียน LIA',       tag: 'ม.24(5)' },
      { href: '/lia-dispatch',   label: 'ประเมินชุด + แจ้งแผนก', tag: 'ม.41' },
      { href: '/consent',        label: 'ความยินยอม',        tag: 'ม.19' },
      { href: '/legal',          label: 'ทะเบียนกฎหมาย',     tag: null },
    ],
  },
  {
    group: 'สิทธิเจ้าของข้อมูล',
    items: [
      { href: '/rights',         label: 'คำขอใช้สิทธิ',      tag: 'ม.30' },
      { href: '/objections',     label: 'คำคัดค้าน',         tag: 'ม.32' },
      { href: '/awareness-report', label: 'รายงานการรับทราบ', tag: 'ม.23' },
      { href: '/articles',       label: 'บทความให้ความรู้',  tag: 'AI' },
    ],
  },
  {
    group: 'ความเสี่ยงและมาตรการ',
    items: [
      { href: '/risks',          label: 'ทะเบียนความเสี่ยง', tag: '27005' },
      { href: '/isms',           label: 'มาตรการ ISMS (SoA)', tag: '27001' },
      { href: '/breach',         label: 'Data Breach',       tag: 'ม.37' },
    ],
  },
  {
    group: 'ตรวจสอบและรายงาน',
    items: [
      { href: '/compliance-check', label: 'ตรวจการปฏิบัติตาม กม.', tag: 'AI' },
      { href: '/audit',          label: 'Audit Trail',       tag: 'ม.37' },
      { href: '/access-control', label: 'สิทธิ์การเข้าถึง',   tag: '4(6)' },
      { href: '/reports',        label: 'รายงาน',            tag: null },
      { href: '/help',           label: 'คู่มือการใช้งาน',   tag: null },
    ],
  },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const { data: session } = useSession()
  const user = session?.user as { name?: string; email?: string; role?: string; dept?: string } | undefined

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
      {/* Sidebar */}
      <aside
        className="w-52 flex flex-col shrink-0"
        style={{ borderRight: '1px solid var(--border)', background: 'var(--bg)' }}
      >
        {/* Logo */}
        <div className="px-5 py-5 shrink-0" style={{ borderBottom: '1px solid var(--border)' }}>
          <Image
            src="/rbf-logo.png"
            alt="R&B Food Supply"
            width={120}
            height={48}
            className="mb-2"
            style={{ objectFit: 'contain', objectPosition: 'left' }}
          />
          <p className="text-[13px] font-bold mt-0.5" style={{ color: 'var(--text)', letterSpacing: '-0.02em' }}>
            PDPA Manager
          </p>
        </div>

        {/* Nav */}
        {/* min-h-0 จำเป็นกับ flex item เพราะค่าตั้งต้น min-height:auto ทำให้เมนูดันความสูงจนล้นแทนที่จะเลื่อน */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-3">
          {nav.map((section, si) => (
            <div key={section.group} style={{ marginTop: si === 0 ? 0 : '14px' }}>
              <p
                className="px-3 pb-1.5 text-[9px] font-bold uppercase"
                style={{ color: 'var(--text-faint)', letterSpacing: '0.12em' }}
              >
                {section.group}
              </p>
              <div className="space-y-px">
                {section.items.map((item) => {
                  // ต้องเทียบแบบมีขอบเขต มิฉะนั้น /lia-dispatch จะทำให้ /lia สว่างไปด้วย
                  const active = path === item.href || path.startsWith(item.href + '/')
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center justify-between px-3 py-2 rounded text-[13px] transition-colors"
                      style={{
                        color: active ? 'var(--text)' : 'var(--text-muted)',
                        background: active ? 'var(--bg-subtle)' : 'transparent',
                        fontWeight: active ? 600 : 400,
                        borderLeft: active ? '2px solid var(--accent)' : '2px solid transparent',
                      }}
                    >
                      <span>{item.label}</span>
                      {item.tag && (
                        <span className="text-[10px] font-mono" style={{ color: active ? 'var(--accent)' : 'var(--text-faint)' }}>
                          {item.tag}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User */}
        <div className="px-5 py-4 shrink-0" style={{ borderTop: '1px solid var(--border)' }}>
          <p className="text-[12px] font-semibold truncate" style={{ color: 'var(--text)' }}>
            {user?.name ?? '—'}
          </p>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {user?.role === 'admin' ? 'Admin / DPO' : (user?.role ?? 'DPO')}
          </p>
          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="mt-3 text-[11px] tracking-wide transition-colors hover:opacity-60"
            style={{ color: 'var(--text-faint)' }}
          >
            ออกจากระบบ →
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
        {children}
      </main>
    </div>
  )
}
