'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'

const nav = [
  { href: '/ropa',           label: 'RoPA',              icon: '📋' },
  { href: '/scanner',        label: 'OCR Scanner',       icon: '🔍' },
  { href: '/consent',        label: 'ความยินยอม',         icon: '✅' },
  { href: '/breach',         label: 'Data Breach',        icon: '🚨' },
  { href: '/rights',         label: 'สิทธิเจ้าของข้อมูล', icon: '👤' },
  { href: '/privacy-notice', label: 'Privacy Notice',     icon: '📄' },
  { href: '/reports',        label: 'รายงาน',             icon: '📊' },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const { data: session } = useSession()
  const user = session?.user as { name?: string; email?: string; role?: string; dept?: string } | undefined

  return (
    <div className="flex h-screen overflow-hidden bg-[#07080f]">
      {/* Sidebar */}
      <aside className="w-56 bg-[#0d0f1a] border-r border-white/8 flex flex-col shrink-0">
        <div className="px-4 py-5 border-b border-white/8">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-6 h-6 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-md flex items-center justify-center text-white text-xs font-bold">R</div>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">R&B Food Supply</p>
          </div>
          <p className="text-sm font-bold text-white mt-0.5">PDPA Manager</p>
        </div>

        <nav className="flex-1 p-3 space-y-0.5">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                path.startsWith(item.href)
                  ? 'bg-cyan-500/10 text-cyan-400 font-medium'
                  : 'text-gray-500 hover:bg-white/5 hover:text-gray-300'
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-white/8 space-y-1">
          <p className="text-xs text-gray-300 font-medium">{user?.name ?? '—'}</p>
          <p className="text-xs text-gray-500">{user?.role === 'admin' ? 'Admin / DPO' : (user?.role ?? 'DPO')}</p>
          <p className="text-xs text-gray-600 truncate">{user?.email}</p>
          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="mt-2 w-full text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 py-1.5 rounded-lg transition-colors text-left px-2"
          >
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto bg-[#07080f]">{children}</main>
    </div>
  )
}
