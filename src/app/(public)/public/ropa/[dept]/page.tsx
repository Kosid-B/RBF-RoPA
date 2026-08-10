import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getDept } from '@/lib/ropa-db'
import type { RopaActivity } from '@/lib/ropa-db'

export const metadata: Metadata = { title: 'รายละเอียด RoPA | R&B Food Supply' }

const LAW_COLOR: Record<string, { color: string; borderColor: string }> = {
  'ม.24(1)': { color: '#1d4ed8', borderColor: '#1d4ed8' },
  'ม.24(2)': { color: '#b91c1c', borderColor: '#b91c1c' },
  'ม.24(3)': { color: '#166534', borderColor: '#166534' },
  'ม.24(4)': { color: '#6b21a8', borderColor: '#6b21a8' },
  'ม.24(5)': { color: '#92400e', borderColor: '#92400e' },
  'ม.24(6)': { color: '#0f766e', borderColor: '#0f766e' },
  'ม.26':    { color: '#cc1e1e', borderColor: '#cc1e1e' },
}

function toPublicActivity(act: RopaActivity) {
  return {
    id: act.id,
    activity: act.activity,
    purpose: act.purpose,
    dataSubject: act.dataSubject,
    dataTypes: act.dataTypes,
    recipients: act.recipients,
    retention: act.retention,
    lawfulBasis: act.lawfulBasis,
    lawSection: act.lawSection,
    sensitive: act.sensitive,
  }
}

function FieldRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', marginTop: '10px' }}>
      <p className="text-[10px] font-bold tracking-[0.08em] uppercase mb-1" style={{ color: 'var(--text-faint)' }}>
        {label}
      </p>
      <p className={`text-[12px] ${mono ? 'font-mono' : ''}`} style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>
        {value}
      </p>
    </div>
  )
}

export default async function PublicRopaDetailPage({ params }: { params: Promise<{ dept: string }> }) {
  const { dept: deptSlug } = await params
  const deptName = decodeURIComponent(deptSlug)
  const data = getDept(deptName)
  if (!data) notFound()

  const publicActivities = data.activities.map(toPublicActivity)

  return (
    <div>

      {/* ── Back link ──────────────────────────────────────── */}
      <Link
        href="/public/ropa"
        className="inline-flex items-center gap-2 text-[11px] font-bold tracking-wide uppercase mb-8"
        style={{ color: 'var(--text-faint)' }}
      >
        ← กลับ
      </Link>

      {/* ── Page header ────────────────────────────────────── */}
      <div className="mb-10">
        <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-3" style={{ color: 'var(--text-faint)' }}>
          มาตรา 39 · บันทึกกิจกรรมการประมวลผล
        </p>
        <div className="flex items-baseline gap-4 mb-2">
          <h1
            className="font-bold"
            style={{ fontSize: '1.875rem', letterSpacing: '-0.035em', lineHeight: 1.1, color: 'var(--text)' }}
          >
            {data.dept}
          </h1>
          <span
            className="text-[11px] font-bold tracking-[0.06em] uppercase px-2.5 py-1"
            style={{ border: '1px solid var(--border)', color: 'var(--text-faint)' }}
          >
            {data.count} กิจกรรม
          </span>
        </div>
        <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
          บันทึกกิจกรรมการประมวลผลข้อมูลส่วนบุคคล ตาม ม.39 พ.ร.บ. PDPA 2562
        </p>
      </div>

      {/* ── Privacy notice ─────────────────────────────────── */}
      <div
        className="px-4 py-3 mb-8 text-[11px]"
        style={{ borderLeft: '2px solid var(--border-mid)', color: 'var(--text-faint)' }}
      >
        ข้อมูลบางส่วน เช่น สถานที่จัดเก็บและมาตรการความปลอดภัย ไม่แสดงในหน้าสาธารณะ ·
        ติดต่อ DPO: support@b-tctraining.com
      </div>

      {/* ── Activity cards ─────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', background: 'var(--border)' }}>
        {publicActivities.map((act) => {
          const lawStyle = LAW_COLOR[act.lawSection ?? ''] ?? { color: 'var(--text-muted)', borderColor: 'var(--border)' }
          return (
            <div
              key={act.id}
              className="px-6 py-5"
              style={{
                background: 'var(--bg)',
                borderLeft: act.sensitive ? '3px solid var(--accent)' : '3px solid transparent',
              }}
            >
              {/* Card top row */}
              <div className="flex items-start justify-between gap-6 mb-1">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-[10px] font-mono" style={{ color: 'var(--text-faint)' }}>
                    {act.id}
                  </span>
                  <h3
                    className="font-semibold"
                    style={{ fontSize: '0.875rem', letterSpacing: '-0.01em', color: 'var(--text)' }}
                  >
                    {act.activity || '(ไม่ระบุชื่อกิจกรรม)'}
                  </h3>
                  {act.sensitive && (
                    <span
                      className="text-[9px] font-bold tracking-[0.08em] uppercase px-2 py-0.5"
                      style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
                    >
                      ม.26 ข้อมูลอ่อนไหว
                    </span>
                  )}
                </div>
                {act.lawSection && (
                  <span
                    className="shrink-0 text-[10px] font-bold tracking-[0.06em] uppercase px-2 py-1"
                    style={{ border: '1px solid', ...lawStyle }}
                  >
                    {act.lawSection}
                  </span>
                )}
              </div>

              {/* Detail fields */}
              <div className="grid grid-cols-2 gap-x-8 mt-2">
                {act.dataSubject && (
                  <FieldRow label="เจ้าของข้อมูล" value={act.dataSubject} />
                )}
                {act.retention && (
                  <FieldRow label="ระยะเวลาเก็บ" value={act.retention} mono />
                )}
                {act.purpose && (
                  <div className="col-span-2" style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', marginTop: '10px' }}>
                    <p className="text-[10px] font-bold tracking-[0.08em] uppercase mb-1" style={{ color: 'var(--text-faint)' }}>
                      วัตถุประสงค์
                    </p>
                    <p className="text-[12px]" style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>
                      {act.purpose}
                    </p>
                  </div>
                )}
                {act.dataTypes && (
                  <div className="col-span-2" style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', marginTop: '10px' }}>
                    <p className="text-[10px] font-bold tracking-[0.08em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
                      ประเภทข้อมูล
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {act.dataTypes.split(/[,/\n]/).map(t => t.trim()).filter(Boolean).map(t => (
                        <span
                          key={t}
                          className="text-[10px] px-2 py-0.5"
                          style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {act.recipients && (
                  <div className="col-span-2" style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', marginTop: '10px' }}>
                    <p className="text-[10px] font-bold tracking-[0.08em] uppercase mb-1" style={{ color: 'var(--text-faint)' }}>
                      ผู้รับข้อมูล
                    </p>
                    <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>{act.recipients}</p>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Footer note ────────────────────────────────────── */}
      <p
        className="text-[11px] text-center mt-8"
        style={{ color: 'var(--text-faint)' }}
      >
        อนุมัติโดย DPO: โฆษิต แก้วเต่า · อ้างอิง ม.39 พ.ร.บ. PDPA 2562
      </p>

    </div>
  )
}
