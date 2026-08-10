import Image from 'next/image'
import Link from 'next/link'

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)', color: 'var(--text)' }}>

      {/* ── Header ─────────────────────────────────────────── */}
      <header style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-4xl mx-auto px-8 py-4 flex items-center justify-between">
          <Link href="/public/ropa" className="flex items-center gap-4">
            <Image
              src="/rbf-logo.png"
              alt="R&B Food Supply"
              width={96}
              height={36}
              style={{ objectFit: 'contain', objectPosition: 'left' }}
            />
            <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: '16px' }}>
              <p className="text-[11px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--text-faint)' }}>
                ความโปร่งใสด้านข้อมูลส่วนบุคคล
              </p>
            </div>
          </Link>

          <span
            className="text-[10px] font-bold tracking-[0.1em] uppercase px-3 py-1.5"
            style={{ border: '1px solid var(--border)', color: 'var(--text-faint)' }}
          >
            อ่านอย่างเดียว
          </span>
        </div>
      </header>

      {/* ── Content ────────────────────────────────────────── */}
      <main className="max-w-4xl mx-auto px-8 py-12">
        {children}
      </main>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer style={{ borderTop: '1px solid var(--border)', marginTop: '80px' }}>
        <div className="max-w-4xl mx-auto px-8 py-5 flex items-center justify-between">
          <p className="text-[11px]" style={{ color: 'var(--text-faint)' }}>
            บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด (มหาชน)
            <span style={{ margin: '0 8px', color: 'var(--border)' }}>|</span>
            DPO: โฆษิต แก้วเต่า · support@b-tctraining.com
          </p>
          <p className="text-[11px] font-mono" style={{ color: 'var(--text-faint)' }}>
            พ.ร.บ. PDPA 2562
          </p>
        </div>
      </footer>

    </div>
  )
}
