import type { Metadata } from "next"
import Link from "next/link"
import { getAllDepts, getDeptLawful, ROPA_DB } from "@/lib/ropa-db"
import { DATA_SUBJECT_RIGHTS } from "@/lib/law-basis"

export const metadata: Metadata = { title: "RoPA สาธารณะ | R&B Food Supply" }

const LAW_COLOR: Record<string, string> = {
  "ม.24(1)": "color:#1d4ed8;border-color:#1d4ed8",
  "ม.24(2)": "color:#b91c1c;border-color:#b91c1c",
  "ม.24(3)": "color:#166534;border-color:#166534",
  "ม.24(4)": "color:#6b21a8;border-color:#6b21a8",
  "ม.24(5)": "color:#92400e;border-color:#92400e",
  "ม.24(6)": "color:#0f766e;border-color:#0f766e",
  "ม.26":    "color:#cc1e1e;border-color:#cc1e1e",
}

export default function PublicRopaPage() {
  const depts = getAllDepts()

  return (
    <div>

      {/* ── Eyebrow ──────────────────────────────────────────── */}
      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-4" style={{ color: 'var(--text-faint)' }}>
        มาตรา 39 · พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562
      </p>

      {/* ── Hero heading ─────────────────────────────────────── */}
      <h1
        className="font-bold mb-2"
        style={{ fontSize: '2.25rem', letterSpacing: '-0.04em', lineHeight: 1.1, color: 'var(--text)' }}
      >
        บันทึกกิจกรรม<br />การประมวลผลข้อมูล
      </h1>
      <p className="text-[13px] mb-10" style={{ color: 'var(--text-muted)' }}>
        Record of Processing Activities (RoPA) — เปิดเผยเพื่อความโปร่งใสตามกฎหมาย
      </p>

      {/* ── Stat row ─────────────────────────────────────────── */}
      <div className="grid grid-cols-3 mb-10" style={{ border: '1px solid var(--border)' }}>
        {[
          { value: ROPA_DB.total.toLocaleString(), label: 'กิจกรรมการประมวลผล', sub: 'Processing activities' },
          { value: depts.length,                   label: 'แผนก/ฝ่าย',          sub: 'Departments' },
          { value: '2569',                         label: 'ปีที่อัปเดต',         sub: 'Last updated' },
        ].map((s, i) => (
          <div
            key={s.label}
            className="px-6 py-5"
            style={{ borderLeft: i > 0 ? '1px solid var(--border)' : 'none' }}
          >
            <p className="text-[10px] font-bold tracking-[0.1em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
              {s.label}
            </p>
            <p
              className="font-bold"
              style={{ fontSize: '2rem', letterSpacing: '-0.04em', lineHeight: 1, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}
            >
              {s.value}
            </p>
            <p className="text-[11px] mt-1" style={{ color: 'var(--text-faint)' }}>{s.sub}</p>
          </div>
        ))}
      </div>

      {/* ── Notice strip ─────────────────────────────────────── */}
      <div
        className="flex items-start gap-4 px-5 py-4 mb-8"
        style={{ borderLeft: '2px solid var(--accent)', background: 'var(--accent-bg)' }}
      >
        <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
          <span className="font-bold" style={{ color: 'var(--accent)' }}>ข้อมูลนี้เปิดเผยเพื่อความโปร่งใส</span>
          {' '}— เจ้าของข้อมูลสามารถใช้สิทธิตาม ม.30–36 โดยติดต่อ DPO ของบริษัท
        </p>
        <Link
          href="/public/privacy-notice"
          className="shrink-0 text-[11px] font-bold tracking-wide uppercase px-3 py-2 whitespace-nowrap"
          style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
        >
          Privacy Notice →
        </Link>
      </div>

      {/* ── Dept table ───────────────────────────────────────── */}
      <div style={{ border: '1px solid var(--border)' }}>

        {/* Table header */}
        <div
          className="grid px-6 py-3"
          style={{
            gridTemplateColumns: '1fr 72px 110px 80px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-subtle)',
          }}
        >
          {['แผนก / ฝ่าย', 'กิจกรรม', 'ฐานกฎหมายหลัก', ''].map((h, i) => (
            <p
              key={h + i}
              className="text-[10px] font-bold tracking-[0.1em] uppercase"
              style={{ color: 'var(--text-faint)', textAlign: i === 1 ? 'center' : 'left' }}
            >
              {h}
            </p>
          ))}
        </div>

        {/* Rows */}
        {depts.map((d, idx) => {
          const lawful = getDeptLawful(d)
          const lawStyle = LAW_COLOR[lawful] ?? 'color:var(--text-muted);border-color:var(--border)'
          return (
            <div
              key={d.dept}
              className="grid px-6 py-3.5 items-center"
              style={{
                gridTemplateColumns: '1fr 72px 110px 80px',
                borderTop: idx > 0 ? '1px solid var(--border)' : 'none',
              }}
            >
              <p className="text-[13px] font-medium" style={{ color: 'var(--text)' }}>{d.dept}</p>
              <p
                className="text-[13px] font-bold text-center"
                style={{ color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}
              >
                {d.count}
              </p>
              <div>
                <span
                  className="text-[10px] font-bold tracking-[0.06em] uppercase px-2 py-1"
                  style={{ border: '1px solid', ...Object.fromEntries(lawStyle.split(';').filter(Boolean).map(s => { const [k,v]=s.split(':'); return [k.trim(),v.trim()] })) }}
                >
                  {lawful}
                </span>
              </div>
              <div className="flex justify-end">
                <Link
                  href={`/public/ropa/${encodeURIComponent(d.dept)}`}
                  className="text-[11px] font-bold tracking-wide uppercase"
                  style={{ color: 'var(--accent)' }}
                >
                  ดูรายละเอียด →
                </Link>
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Rights grid ──────────────────────────────────────── */}
      <div className="mt-12" style={{ borderTop: '1px solid var(--border)', paddingTop: '40px' }}>
        <p className="text-[10px] font-bold tracking-[0.12em] uppercase mb-6" style={{ color: 'var(--text-faint)' }}>
          สิทธิของเจ้าของข้อมูลส่วนบุคคล — มาตรา 23, 30–35 และ 73
        </p>
        <div className="grid grid-cols-4 gap-4">
          {DATA_SUBJECT_RIGHTS.map(r => (
            <div key={r.law} style={{ borderTop: '2px solid var(--border)', paddingTop: '12px' }}>
              <p className="text-[10px] font-bold tracking-wide font-mono mb-1" style={{ color: 'var(--accent)' }}>
                {r.law}
              </p>
              <p className="text-[12px] font-semibold" style={{ color: 'var(--text)' }}>{r.title}</p>
              <p className="text-[10px] mt-1" style={{ color: 'var(--text-faint)', lineHeight: 1.45 }}>{r.desc}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] mt-8" style={{ color: 'var(--text-faint)' }}>
          ติดต่อ DPO:{' '}
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>โฆษิต แก้วเต่า</span>
          {' '}· support@b-tctraining.com · ตาม ม.41 พ.ร.บ. PDPA 2562
        </p>
      </div>

    </div>
  )
}
