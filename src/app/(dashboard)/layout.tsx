'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const nav = [
  { href: '/ropa',    label: 'RoPA',              icon: '📋' },
  { href: '/scanner', label: 'OCR Scanner',       icon: '🔍' },
  { href: '/consent', label: 'ความยินยอม',         icon: '✅' },
  { href: '/breach',  label: 'Data Breach',        icon: '🚨' },
  { href: '/rights',  label: 'สิทธิเจ้าของข้อมูล', icon: '👤' },
  { href: '/reports', label: 'รายงาน',             icon: '📊' },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col shrink-0">
        <div className="px-4 py-5 border-b border-gray-100">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">R&B Food Supply</p>
          <p className="text-base font-semibold text-gray-800 mt-0.5">PDPA Manager</p>
        </div>
        <nav className="flex-1 p-3 space-y-0.5">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                path.startsWith(item.href)
                  ? 'bg-blue-50 text-blue-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="p-4 border-t border-gray-100">
          <p className="text-xs text-gray-400">DPO: โฆษิต แก้วเต่า</p>
          <p className="text-xs text-gray-300 mt-0.5">พ.ร.บ. PDPA 2562</p>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}
