import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'PDPA Manager | R&B Food Supply' }

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#07080f] text-white flex flex-col">

      {/* Navbar */}
      <nav className="flex items-center justify-between px-8 py-5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">R</div>
          <span className="font-semibold text-white tracking-wide">PDPA Manager</span>
        </div>
        <Link
          href="/login"
          className="px-5 py-2 text-sm font-semibold border border-white/20 rounded-full hover:bg-white/10 transition-colors"
        >
          เข้าสู่ระบบ
        </Link>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center text-center px-6 pb-20">

        {/* Badge */}
        <div className="mb-10 inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/5 text-xs tracking-widest text-cyan-400 uppercase font-medium">
          <span className="text-cyan-300">✦</span>
          POWERED BY AI · พ.ร.บ. PDPA 2562
          <span className="text-cyan-300">✦</span>
        </div>

        {/* Headline */}
        <h1 className="text-5xl md:text-7xl font-black leading-tight mb-6 max-w-4xl">
          <span className="text-white">จัดการ</span>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400"> PDPA</span>
          <br />
          <span className="text-white">ครบวงจร</span>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400"> อัตโนมัติ</span>
        </h1>

        {/* Sub */}
        <p className="text-gray-400 text-lg max-w-xl leading-relaxed mb-3">
          ระบบ PDPA Manager สำหรับ R&B Food Supply
        </p>
        <p className="text-gray-500 text-base max-w-2xl leading-relaxed mb-12">
          RoPA 1,978 กิจกรรม · AI วิเคราะห์ฐานกฎหมาย ม.24 · Privacy Notice อัตโนมัติ ·{' '}
          <strong className="text-gray-300">DPO รับรองทุกขั้นตอน</strong>
        </p>

        {/* CTA */}
        <div className="flex flex-col items-center gap-4">
          <Link
            href="/login"
            className="px-10 py-4 text-base font-bold bg-gradient-to-r from-amber-400 to-amber-500 text-gray-900 rounded-2xl hover:from-amber-300 hover:to-amber-400 transition-all shadow-lg shadow-amber-500/25 hover:shadow-amber-400/40 hover:-translate-y-0.5"
          >
            เข้าสู่ระบบ PDPA Manager
          </Link>
          <Link
            href="/public/ropa"
            className="text-sm text-gray-500 hover:text-cyan-400 transition-colors underline underline-offset-4"
          >
            ดู RoPA สาธารณะ (ไม่ต้อง Login)
          </Link>
        </div>

        {/* Features grid */}
        <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl w-full">
          {[
            { icon: '📋', label: 'RoPA', desc: '1,978 กิจกรรม 27 แผนก' },
            { icon: '🤖', label: 'AI Agent', desc: 'วิเคราะห์ฐานกฎหมาย ม.24' },
            { icon: '📄', label: 'Privacy Notice', desc: 'สร้างตาม ม.23 อัตโนมัติ' },
            { icon: '🔐', label: 'DPO Approval', desc: 'รับรองทุก Record' },
          ].map((f) => (
            <div key={f.label} className="bg-white/5 border border-white/10 rounded-2xl p-4 text-left hover:bg-white/8 hover:border-white/20 transition-colors">
              <p className="text-2xl mb-2">{f.icon}</p>
              <p className="text-sm font-semibold text-white mb-0.5">{f.label}</p>
              <p className="text-xs text-gray-500">{f.desc}</p>
            </div>
          ))}
        </div>

        {/* Law reference */}
        <div className="mt-12 flex flex-wrap justify-center gap-2">
          {['ม.23 Privacy Notice','ม.24 Lawful Basis','ม.26 Sensitive Data','ม.37 Security','ม.39 RoPA'].map((m) => (
            <span key={m} className="text-xs px-3 py-1 bg-white/5 border border-white/10 rounded-full text-gray-400">
              {m}
            </span>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 px-8 py-4 flex items-center justify-between text-xs text-gray-600">
        <span>บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด</span>
        <span>DPO: โฆษิต แก้วเต่า · support@b-tctraining.com</span>
      </footer>
    </div>
  )
}
