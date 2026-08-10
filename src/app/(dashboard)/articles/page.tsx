'use client'

import { useEffect, useMemo, useState } from 'react'

interface Rating { count: number; average: number; distribution: [number, number, number, number, number] }
interface Article {
  id: string; title: string; summary: string; body: string
  law: string; tags: string[]; status: 'draft' | 'published' | 'rejected'
  createdAt: string; createdBy: string
  reviewedAt: string | null; reviewedBy: string | null; reviewNote: string
  publishedAt: string | null
  rating: Rating
}

const STATUS_LABEL = { draft: 'รออนุมัติ', published: 'เผยแพร่แล้ว', rejected: 'ไม่อนุมัติ' }
const STATUS_COLOR = { draft: '#92400e', published: '#166534', rejected: 'var(--accent)' }

export default function ArticlesAdminPage() {
  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState<'draft' | 'published' | 'rejected' | 'all'>('draft')
  const [openId, setOpenId] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [body, setBody] = useState('')
  const [note, setNote] = useState('')

  async function load() {
    try {
      const r = await fetch('/api/articles/review')
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setArticles(d.articles ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const shown = useMemo(
    () => articles.filter(a => filter === 'all' || a.status === filter), [articles, filter])
  const counts = useMemo(() => ({
    draft: articles.filter(a => a.status === 'draft').length,
    published: articles.filter(a => a.status === 'published').length,
    rejected: articles.filter(a => a.status === 'rejected').length,
  }), [articles])

  function openEditor(a: Article) {
    setOpenId(a.id); setTitle(a.title); setSummary(a.summary); setBody(a.body)
    setNote(a.reviewNote); setError('')
  }

  async function generate() {
    setBusy(true); setError('')
    try {
      const r = await fetch('/api/articles/generate', { method: 'POST' })
      const d = await r.json()
      if (!d.ok) throw new Error(d.error)
      await load()
      setFilter('draft')
      openEditor({ ...d.article, rating: { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] } })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }

  async function review(id: string, approve: boolean) {
    setBusy(true); setError('')
    try {
      const r = await fetch('/api/articles/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, approve, note, title, summary, body }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      await load()
      setOpenId(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>

  return (
    <div className="p-6 max-w-5xl">

      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        PDPA Awareness · Content Review
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        บทความให้ความรู้
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)' }}>
        ระบบร่างบทความอัตโนมัติสัปดาห์ละหนึ่งฉบับ DPO ต้องตรวจและอนุมัติก่อนจึงจะเผยแพร่บนหน้าสำหรับพนักงาน
      </p>

      <div className="grid grid-cols-3 mb-5" style={{ border: '1px solid var(--border)' }}>
        {([['draft', 'รออนุมัติ'], ['published', 'เผยแพร่แล้ว'], ['rejected', 'ไม่อนุมัติ']] as const).map(([k, l], i) => (
          <div key={k} style={{ padding: '14px 16px', borderLeft: i > 0 ? '1px solid var(--border)' : undefined }}>
            <p className="text-[26px] font-bold leading-none"
              style={{ color: STATUS_COLOR[k], fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.04em' }}>
              {counts[k]}
            </p>
            <p className="text-[10px] mt-1.5 font-medium uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>{l}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 mb-4">
        {(['draft', 'published', 'rejected', 'all'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className="px-3 py-1.5 text-[11px] font-semibold"
            style={{
              border: '1px solid var(--border)',
              background: filter === f ? 'var(--text)' : 'var(--bg)',
              color: filter === f ? 'var(--bg)' : 'var(--text-muted)',
            }}>
            {f === 'all' ? 'ทั้งหมด' : STATUS_LABEL[f]}
          </button>
        ))}
        <button onClick={generate} disabled={busy}
          className="ml-auto px-4 py-1.5 text-[11px] font-bold disabled:opacity-40"
          style={{ background: 'var(--text)', color: 'var(--bg)' }}>
          {busy ? 'กำลังสร้าง…' : 'สร้างบทความใหม่ด้วย AI'}
        </button>
      </div>

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      <div style={{ borderTop: '1px solid var(--border)' }}>
        {shown.map(a => (
          <div key={a.id} style={{ borderBottom: '1px solid var(--border)' }}>
            <button onClick={() => openId === a.id ? setOpenId(null) : openEditor(a)}
              className="w-full text-left"
              style={{
                display: 'grid', gridTemplateColumns: '1fr 90px 130px 110px',
                gap: '12px', padding: '12px 14px', alignItems: 'center',
                borderLeft: `3px solid ${STATUS_COLOR[a.status]}`,
                background: openId === a.id ? 'var(--bg-subtle)' : 'var(--bg)',
              }}>
              <span>
                <span className="block text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{a.title}</span>
                <span className="block text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>
                  {a.createdBy === 'ai' ? 'ร่างโดย AI' : a.createdBy} · {new Date(a.createdAt).toLocaleDateString('th-TH')}
                </span>
              </span>
              <span className="text-[10px] font-mono font-bold" style={{ color: 'var(--accent)' }}>{a.law}</span>
              <span className="text-[11px] font-bold" style={{ color: STATUS_COLOR[a.status] }}>{STATUS_LABEL[a.status]}</span>
              <span className="text-[11px] text-right" style={{ color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                {a.rating.count ? `★ ${a.rating.average} · ${a.rating.count}` : '—'}
              </span>
            </button>

            {openId === a.id && (
              <div className="px-5 pb-5 pt-2" style={{ background: 'var(--bg-subtle)' }}>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
                  ตรวจและแก้ไขก่อนอนุมัติ
                </p>

                <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>หัวข้อ</label>
                <input value={title} onChange={e => setTitle(e.target.value)} className="sw-input mb-3" style={{ fontSize: '13px' }} />

                <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>สรุปย่อ</label>
                <textarea value={summary} onChange={e => setSummary(e.target.value)} rows={2}
                  className="sw-input mb-3" style={{ fontSize: '12px', resize: 'vertical' }} />

                <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>เนื้อหา</label>
                <textarea value={body} onChange={e => setBody(e.target.value)} rows={16}
                  className="sw-input mb-3" style={{ fontSize: '12px', lineHeight: 1.7, resize: 'vertical' }} />

                <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>บันทึกการตรวจ</label>
                <input value={note} onChange={e => setNote(e.target.value)} className="sw-input mb-4"
                  style={{ fontSize: '12px' }} placeholder="เหตุผลการอนุมัติหรือไม่อนุมัติ" />

                <div className="sw-alert sw-alert-warn text-[11px] mb-3">
                  บทความร่างโดย AI ต้องผ่านการตรวจของ DPO ทุกฉบับ โดยเฉพาะเลขมาตราและตัวอย่างที่ยกมา
                  ห้ามเผยแพร่โดยไม่ได้อ่านเนื้อหาจริง
                </div>

                <div className="flex items-center gap-2">
                  <button onClick={() => review(a.id, true)} disabled={busy}
                    className="px-4 py-2 text-[12px] font-bold disabled:opacity-40"
                    style={{ background: '#166534', color: '#fff' }}>
                    อนุมัติและเผยแพร่
                  </button>
                  <button onClick={() => review(a.id, false)} disabled={busy}
                    className="px-4 py-2 text-[12px] font-semibold disabled:opacity-40"
                    style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}>
                    ไม่อนุมัติ
                  </button>
                  <button onClick={() => setOpenId(null)} className="ml-auto text-[11px]" style={{ color: 'var(--text-faint)' }}>
                    ปิด
                  </button>
                </div>

                {a.reviewedAt && (
                  <p className="text-[10px] mt-3" style={{ color: 'var(--text-faint)' }}>
                    ตรวจล่าสุดโดย {a.reviewedBy} · {new Date(a.reviewedAt).toLocaleString('th-TH')}
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
        {!shown.length && (
          <p className="py-10 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>
            ไม่มีบทความในสถานะนี้
          </p>
        )}
      </div>
    </div>
  )
}
