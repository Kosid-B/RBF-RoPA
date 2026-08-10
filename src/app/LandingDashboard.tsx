'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { basisShort, basisColor } from '@/lib/law-basis'

/**
 * แดชบอร์ดความโปร่งใสบนหน้าแรก
 *
 * แสดงเฉพาะข้อมูลระดับองค์กรที่เปิดเผยได้ตามหลักความโปร่งใส ม.23 และ ม.39
 * ไม่แสดงข้อมูลรายบุคคลของพนักงาน ซึ่งอยู่ในหน้าสำหรับ DPO เท่านั้น
 *
 * วาดกราฟด้วย SVG ในสไตล์เดียวกับระบบ ไม่พึ่งไลบรารีภายนอก
 * เพื่อไม่ให้หน้าสาธารณะต้องโหลดสคริปต์จากโดเมนอื่น
 */

export interface DeptRow {
  dept: string
  count: number
  sensitive: number
  bases: Record<string, number>
}

interface Rating { count: number; average: number; distribution: [number, number, number, number, number] }
interface Article { id: string; title: string; law: string; publishedAt: string | null; rating: Rating; myRating: number | null }
interface Engagement { articleCount: number; ratedCount: number; totalVotes: number; overallAverage: number; participants: number }

type SortKey = 'dept' | 'count' | 'sensitive'

export default function LandingDashboard({ depts, basisOrder }: { depts: DeptRow[]; basisOrder: string[] }) {
  const [deptFilter, setDeptFilter] = useState('')
  const [basisFilter, setBasisFilter] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('count')
  const [sortDesc, setSortDesc] = useState(true)

  const [articles, setArticles] = useState<Article[]>([])
  const [engagement, setEngagement] = useState<Engagement | null>(null)

  // ── ประตูยืนยันตัวตนของพนักงานสำหรับให้คะแนน (ไม่ต้องเข้าสู่ระบบ) ──
  const [identifier, setIdentifier] = useState('')
  const [token, setToken] = useState('')
  const [me, setMe] = useState<{ name: string; dept: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [gateError, setGateError] = useState('')

  const loadArticles = useCallback(async (t?: string) => {
    try {
      const r = await fetch(`/api/articles${t ? `?token=${encodeURIComponent(t)}` : ''}`)
      const d = await r.json()
      setArticles(d.articles ?? [])
      setEngagement(d.engagement ?? null)
    } catch { /* หน้าแรกยังใช้งานได้แม้ดึงบทความไม่สำเร็จ */ }
  }, [])

  useEffect(() => { loadArticles() }, [loadArticles])

  async function verify(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setGateError('')
    try {
      const r = await fetch('/api/awareness/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // track: false — การยืนยันจากหน้าแรกเพื่อให้คะแนน ไม่นับเป็นการเปิดอ่านประกาศตาม ม.23
        body: JSON.stringify({ identifier, track: false }),
      })
      const d = await r.json()
      if (!d.ok) throw new Error(d.error)
      setToken(d.token)
      setMe({ name: d.name, dept: d.dept })
      setIdentifier('')
      loadArticles(d.token)
    } catch (err) {
      setGateError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function rate(articleId: string, stars: number) {
    if (!token) return
    const r = await fetch('/api/articles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, articleId, stars }),
    })
    const d = await r.json()
    if (d.ok) loadArticles(token)
    else setGateError(d.error ?? 'ให้คะแนนไม่สำเร็จ')
  }

  // ── กรองข้อมูล ──
  const rows = useMemo(() => {
    return depts
      .filter(d => !deptFilter || d.dept === deptFilter)
      .map(d => {
        if (!basisFilter) return d
        const n = d.bases[basisFilter] ?? 0
        // เมื่อกรองตามฐาน จำนวนอ่อนไหวประมาณตามสัดส่วนกิจกรรมที่เหลือ
        return {
          ...d,
          count: n,
          sensitive: d.count ? Math.round((d.sensitive * n) / d.count) : 0,
          bases: { [basisFilter]: n },
        }
      })
      .filter(d => d.count > 0)
  }, [depts, deptFilter, basisFilter])

  const kpi = useMemo(() => {
    const total = rows.reduce((s, d) => s + d.count, 0)
    const sensitive = rows.reduce((s, d) => s + d.sensitive, 0)
    const basisSet = new Set<string>()
    rows.forEach(d => Object.keys(d.bases).forEach(b => d.bases[b] > 0 && basisSet.add(b)))
    return { total, depts: rows.length, sensitive, bases: basisSet.size }
  }, [rows])

  const basisTotals = useMemo(() => {
    const m = new Map<string, number>()
    rows.forEach(d => Object.entries(d.bases).forEach(([b, n]) => m.set(b, (m.get(b) ?? 0) + n)))
    return basisOrder
      .map(b => ({ basis: b, count: m.get(b) ?? 0 }))
      .filter(x => x.count > 0)
  }, [rows, basisOrder])

  const sorted = useMemo(() => {
    const arr = [...rows]
    arr.sort((a, b) => {
      const cmp = sortKey === 'dept'
        ? a.dept.localeCompare(b.dept, 'th')
        : (a[sortKey] as number) - (b[sortKey] as number)
      return sortDesc ? -cmp : cmp
    })
    return arr
  }, [rows, sortKey, sortDesc])

  const topDepts = useMemo(() => [...rows].sort((a, b) => b.count - a.count).slice(0, 10), [rows])
  const maxDept = topDepts[0]?.count ?? 1
  const filtered = !!(deptFilter || basisFilter)

  function toggleSort(k: SortKey) {
    if (k === sortKey) setSortDesc(v => !v)
    else { setSortKey(k); setSortDesc(true) }
  }

  const arrow = (k: SortKey) => sortKey === k ? (sortDesc ? ' ▼' : ' ▲') : ''

  return (
    <section id="dashboard" style={{ padding: '48px 0', borderBottom: '1px solid var(--border)', scrollMarginTop: '24px' }}>

      {/* หัวข้อ + ตัวกรอง */}
      <div className="flex items-end justify-between gap-6 mb-6 flex-wrap">
        <div>
          <p style={{
            fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.14em',
            textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '10px',
          }}>
            มาตรา 39 · Transparency Dashboard
          </p>
          <h2 style={{
            fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.035em',
            lineHeight: 1.05, color: 'var(--text)',
          }}>
            ภาพรวมการประมวลผลข้อมูล
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Select value={deptFilter} onChange={setDeptFilter}
            options={[{ v: '', l: `ทุกแผนก (${depts.length})` },
              ...[...depts].sort((a, b) => a.dept.localeCompare(b.dept, 'th')).map(d => ({ v: d.dept, l: d.dept }))]} />
          <Select value={basisFilter} onChange={setBasisFilter}
            options={[{ v: '', l: 'ทุกฐานกฎหมาย' },
              ...basisOrder.map(b => ({ v: b, l: `${b} ${basisShort(b)}` }))]} />
          {filtered && (
            <button onClick={() => { setDeptFilter(''); setBasisFilter('') }}
              style={{ fontSize: '0.8125rem', color: 'var(--accent)', fontWeight: 600, padding: '0 4px' }}>
              ล้างตัวกรอง
            </button>
          )}
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-4" style={{ border: '1px solid var(--border)', marginBottom: '20px' }}>
        {[
          { v: kpi.total, l: 'กิจกรรมการประมวลผล', en: 'Processing Activities', c: 'var(--text)' },
          { v: kpi.depts, l: 'แผนก / ฝ่าย', en: 'Departments', c: 'var(--text)' },
          { v: kpi.bases, l: 'ฐานกฎหมาย ม.24', en: 'Lawful Bases', c: 'var(--text)' },
          { v: kpi.sensitive, l: 'ข้อมูลอ่อนไหว ม.26', en: 'Sensitive Data', c: 'var(--accent)' },
        ].map((s, i) => (
          <div key={s.l} style={{ padding: '20px 22px', borderLeft: i > 0 ? '1px solid var(--border)' : undefined }}>
            <p style={{
              fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.11em',
              textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px',
            }}>{s.l}</p>
            <p style={{
              fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.05em', lineHeight: 1,
              color: s.c, fontVariantNumeric: 'tabular-nums', marginBottom: '4px',
            }}>{s.v.toLocaleString()}</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', letterSpacing: '0.03em' }}>{s.en}</p>
          </div>
        ))}
      </div>

      {/* กราฟสองช่อง */}
      <div className="grid grid-cols-2" style={{ gap: '1px', background: 'var(--border)', border: '1px solid var(--border)', marginBottom: '20px' }}>

        {/* ฐานกฎหมาย */}
        <div style={{ background: 'var(--bg)', padding: '20px 22px' }}>
          <p style={{
            fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.11em',
            textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '16px',
          }}>
            การกระจายฐานกฎหมาย
          </p>
          {basisTotals.length ? (
            <>
              {/* แถบสัดส่วนรวม */}
              <div style={{ display: 'flex', height: '10px', marginBottom: '16px', background: 'var(--bg-muted)' }}>
                {basisTotals.map(b => (
                  <div key={b.basis}
                    title={`${b.basis} ${b.count}`}
                    style={{ width: `${(b.count / kpi.total) * 100}%`, background: basisColor(b.basis) }} />
                ))}
              </div>
              {basisTotals.map(b => {
                const pct = (b.count / kpi.total) * 100
                return (
                  <div key={b.basis} className="flex items-center gap-3" style={{ marginBottom: '9px' }}>
                    <span style={{ width: '9px', height: '9px', background: basisColor(b.basis), flexShrink: 0 }} />
                    <span style={{ fontSize: '0.8125rem', fontFamily: 'monospace', fontWeight: 700, color: 'var(--text)', minWidth: '54px' }}>
                      {b.basis}
                    </span>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text)', flex: 1 }}>
                      {basisShort(b.basis)}
                    </span>
                    <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>
                      {b.count}
                    </span>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums', minWidth: '42px', textAlign: 'right' }}>
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                )
              })}
            </>
          ) : <Empty />}
        </div>

        {/* แผนกที่มีกิจกรรมมากที่สุด */}
        <div style={{ background: 'var(--bg)', padding: '20px 22px' }}>
          <p style={{
            fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.11em',
            textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '16px',
          }}>
            แผนกที่มีกิจกรรมมากที่สุด
          </p>
          {topDepts.length ? topDepts.map(d => (
            <div key={d.dept} style={{ marginBottom: '10px' }}>
              <div className="flex items-baseline justify-between" style={{ marginBottom: '3px' }}>
                <span style={{ fontSize: '0.8125rem', color: 'var(--text)' }}>{d.dept}</span>
                <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>
                  {d.count}
                  {d.sensitive > 0 && (
                    <span style={{ color: 'var(--accent)', fontWeight: 700, marginLeft: '6px' }}>
                      {d.sensitive} อ่อนไหว
                    </span>
                  )}
                </span>
              </div>
              <div style={{ height: '6px', background: 'var(--bg-muted)' }}>
                <div style={{ width: `${(d.count / maxDept) * 100}%`, height: '100%', background: 'var(--text)' }} />
              </div>
            </div>
          )) : <Empty />}
        </div>
      </div>

      {/* การมีส่วนร่วมกับบทความ */}
      {engagement && engagement.articleCount > 0 && (
        <div style={{ border: '1px solid var(--border)', marginBottom: '20px' }}>
          <div className="flex items-center justify-between px-5 py-2.5"
            style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
            <p style={{
              fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.11em',
              textTransform: 'uppercase', color: 'var(--text-muted)',
            }}>
              การมีส่วนร่วมกับบทความให้ความรู้
            </p>
            <Link href="/awareness"
              style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
              พนักงานเข้าอ่านและให้คะแนน →
            </Link>
          </div>

          <div className="grid grid-cols-2" style={{ gap: '1px', background: 'var(--border)' }}>
            <div style={{ background: 'var(--bg)', padding: '18px 22px' }}>
              <div className="grid grid-cols-4">
                {[
                  { v: engagement.articleCount, l: 'บทความ' },
                  { v: engagement.participants ?? 0, l: 'พนักงานที่ร่วม' },
                  { v: engagement.totalVotes, l: 'คะแนนที่ให้' },
                  { v: engagement.overallAverage || '—', l: 'คะแนนเฉลี่ย' },
                ].map(s => (
                  <div key={s.l}>
                    <p style={{
                      fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.04em',
                      lineHeight: 1, color: 'var(--text)', fontVariantNumeric: 'tabular-nums',
                    }}>{s.v}</p>
                    <p style={{ fontSize: '0.75rem', marginTop: '6px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
                      {s.l}
                    </p>
                  </div>
                ))}
              </div>
              <RatingBars articles={articles} />
            </div>

            <div style={{ background: 'var(--bg)', padding: '18px 22px' }}>
              <p style={{ fontSize: '0.6875rem', fontWeight: 700, letterSpacing: '0.11em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '10px' }}>
                {me ? 'ให้คะแนนบทความ' : 'บทความล่าสุด'}
              </p>

              {articles.slice(0, 4).map(a => (
                <div key={a.id} style={{ marginBottom: '11px' }}>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--text)', lineHeight: 1.5, fontWeight: 500, marginBottom: '3px' }}>
                    {a.title}
                  </p>
                  <div className="flex items-center gap-3">
                    {me ? (
                      <Stars value={a.myRating ?? 0} onPick={n => rate(a.id, n)} />
                    ) : (
                      <Stars value={Math.round(a.rating.average)} />
                    )}
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      {a.rating.count ? `${a.rating.average} · ${a.rating.count} เสียง` : 'ยังไม่มีคะแนน'}
                    </span>
                    {me && a.myRating && (
                      <span style={{ fontSize: '0.6875rem', color: '#166534', fontWeight: 600 }}>ให้แล้ว</span>
                    )}
                  </div>
                </div>
              ))}

              {/* ประตูยืนยันตัวตน — ให้คะแนนได้โดยไม่ต้องเข้าสู่ระบบ */}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px', marginTop: '14px' }}>
                {me ? (
                  <div className="flex items-center justify-between gap-3">
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      ยืนยันแล้ว: <span style={{ color: 'var(--text)', fontWeight: 600 }}>{me.name}</span> · {me.dept}
                    </p>
                    <button onClick={() => { setToken(''); setMe(null); loadArticles() }}
                      style={{ fontSize: '0.6875rem', color: 'var(--text-faint)' }}>
                      ออก
                    </button>
                  </div>
                ) : (
                  <form onSubmit={verify}>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', lineHeight: 1.6 }}>
                      พนักงาน RBF ให้คะแนนบทความได้โดยไม่ต้องเข้าสู่ระบบ
                      เพียงยืนยันด้วยอีเมลบริษัทหรือเบอร์โทรศัพท์
                    </p>
                    <div className="flex gap-2">
                      <input
                        value={identifier}
                        onChange={e => setIdentifier(e.target.value)}
                        placeholder="อีเมลบริษัท หรือเบอร์โทรศัพท์"
                        style={{
                          flex: 1, padding: '9px 12px', fontSize: '0.8125rem',
                          border: '1px solid var(--border-mid)', background: 'var(--bg)',
                          color: 'var(--text)', outline: 'none',
                        }}
                      />
                      <button type="submit" disabled={busy || !identifier.trim()}
                        style={{
                          padding: '9px 16px', fontSize: '0.75rem', fontWeight: 700,
                          background: 'var(--text)', color: 'var(--bg)',
                          opacity: busy || !identifier.trim() ? 0.3 : 1,
                          whiteSpace: 'nowrap',
                        }}>
                        {busy ? 'ตรวจสอบ…' : 'ยืนยัน'}
                      </button>
                    </div>
                    {gateError && (
                      <p style={{ fontSize: '0.75rem', color: 'var(--accent)', marginTop: '7px', lineHeight: 1.5 }}>
                        {gateError}
                      </p>
                    )}
                    <p style={{ fontSize: '0.6875rem', color: 'var(--text-faint)', marginTop: '8px', lineHeight: 1.6 }}>
                      อีเมลและเบอร์โทรที่กรอกไม่ถูกบันทึก ระบบแปลงเป็นค่าอ้างอิงที่ย้อนกลับไม่ได้เพื่อเทียบกับทะเบียนพนักงานและกันการให้คะแนนซ้ำเท่านั้น ·
                      คะแนนที่ให้ไม่ระบุว่าเป็นของผู้ใด · ฐาน ม.24(5) คัดค้านได้ตาม ม.32
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ตารางรายแผนก */}
      <div style={{ border: '1px solid var(--border)', overflowX: 'auto' }}>
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 80px 120px 96px',
          borderBottom: '1px solid var(--border-mid)', background: 'var(--bg-subtle)', minWidth: '540px',
        }}>
          {([
            ['แผนก / ฝ่าย', 'dept', 'left'],
            ['กิจกรรม', 'count', 'right'],
            ['ฐานกฎหมาย', null, 'right'],
            ['อ่อนไหว', 'sensitive', 'right'],
          ] as [string, SortKey | null, 'left' | 'right'][]).map(([h, k, al]) => (
            <button key={h} onClick={() => k && toggleSort(k)}
              style={{
                padding: '11px 14px', fontSize: '0.75rem', fontWeight: 700,
                letterSpacing: '0.09em', textTransform: 'uppercase', color: 'var(--text-muted)',
                textAlign: al, cursor: k ? 'pointer' : 'default',
              }}>
              {h}{k ? arrow(k) : ''}
            </button>
          ))}
        </div>

        {sorted.map((d, i) => {
          const main = Object.entries(d.bases).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—'
          return (
            <Link key={d.dept} href={`/public/ropa/${encodeURIComponent(d.dept)}`}
              style={{
                display: 'grid', gridTemplateColumns: '1fr 80px 120px 96px',
                borderTop: i > 0 ? '1px solid var(--border)' : undefined,
                textDecoration: 'none', minWidth: '540px',
              }}>
              <div style={{ padding: '13px 14px', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text)' }}>{d.dept}</div>
              <div style={{ padding: '13px 14px', fontSize: '0.875rem', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--text)' }}>{d.count}</div>
              <div style={{ padding: '13px 14px', fontSize: '0.8125rem', textAlign: 'right', fontFamily: 'monospace', fontWeight: 600, color: basisColor(main) }}>{main}</div>
              <div style={{
                padding: '13px 14px', fontSize: '0.875rem', textAlign: 'right',
                fontVariantNumeric: 'tabular-nums',
                fontWeight: d.sensitive > 0 ? 700 : 400,
                color: d.sensitive > 0 ? 'var(--accent)' : 'var(--text-faint)',
              }}>{d.sensitive > 0 ? d.sensitive : '—'}</div>
            </Link>
          )
        })}

        {!sorted.length && (
          <p style={{ padding: '32px', textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-faint)' }}>
            ไม่มีข้อมูลตามเงื่อนไขที่เลือก
          </p>
        )}
      </div>

      <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '14px', lineHeight: 1.7 }}>
        คลิกชื่อแผนกเพื่อดูรายละเอียดกิจกรรม · คลิกหัวตารางเพื่อเรียงลำดับ ·
        แดชบอร์ดนี้แสดงเฉพาะข้อมูลระดับองค์กร ไม่มีข้อมูลส่วนบุคคลของผู้ใด
      </p>
    </section>
  )
}

/** ดาวให้คะแนน — โหมดอ่านอย่างเดียวเมื่อไม่ส่ง onPick */
function Stars({ value, onPick }: { value: number; onPick?: (n: number) => void }) {
  return (
    <span style={{ display: 'inline-flex', gap: '2px' }}>
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          onClick={onPick ? () => onPick(n) : undefined}
          disabled={!onPick}
          aria-label={`ให้ ${n} ดาว`}
          style={{
            fontSize: '19px', lineHeight: 1,
            color: n <= value ? '#b45309' : 'var(--border-mid)',
            cursor: onPick ? 'pointer' : 'default',
            background: 'none', border: 'none', padding: 0,
          }}
        >
          ★
        </button>
      ))}
    </span>
  )
}

function Empty() {
  return <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', padding: '20px 0' }}>ไม่มีข้อมูล</p>
}

function Select({ value, onChange, options }: {
  value: string; onChange: (v: string) => void; options: { v: string; l: string }[]
}) {
  return (
    <div style={{ position: 'relative' }}>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          appearance: 'none', padding: '9px 32px 9px 13px', fontSize: '0.8125rem',
          fontWeight: 500, color: 'var(--text)', background: 'var(--bg)',
          border: '1px solid var(--border-mid)', outline: 'none', cursor: 'pointer',
          maxWidth: '210px',
        }}>
        {options.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
      <span style={{
        position: 'absolute', right: '11px', top: '50%', transform: 'translateY(-50%)',
        pointerEvents: 'none', fontSize: '8px', color: 'var(--text-faint)',
      }}>▼</span>
    </div>
  )
}

/** การกระจายคะแนนดาวรวมทุกบทความ */
function RatingBars({ articles }: { articles: Article[] }) {
  const dist = [0, 0, 0, 0, 0]
  articles.forEach(a => a.rating.distribution.forEach((n, i) => { dist[i] += n }))
  const total = dist.reduce((s, n) => s + n, 0)
  if (!total) {
    return (
      <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '14px' }}>
        ยังไม่มีพนักงานให้คะแนนบทความ
      </p>
    )
  }
  return (
    <div style={{ marginTop: '14px' }}>
      <p style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '9px' }}>
        การกระจายคะแนน
      </p>
      {[5, 4, 3, 2, 1].map(star => {
        const n = dist[star - 1]
        return (
          <div key={star} className="flex items-center gap-2" style={{ marginBottom: '3px' }}>
            <span style={{ fontSize: '0.8125rem', color: '#b45309', minWidth: '32px', fontWeight: 600 }}>{star} ★</span>
            <span style={{ flex: 1, height: '6px', background: 'var(--bg-muted)' }}>
              <span style={{ display: 'block', width: `${(n / total) * 100}%`, height: '100%', background: '#b45309' }} />
            </span>
            <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums', minWidth: '22px', textAlign: 'right' }}>{n}</span>
          </div>
        )
      })}
    </div>
  )
}
