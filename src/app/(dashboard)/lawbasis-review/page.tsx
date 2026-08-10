'use client'

import { useEffect, useMemo, useState } from 'react'
import { basisShort, basisColor } from '@/lib/law-basis'

interface Item {
  id: string
  dept: string
  activity: string
  purpose: string
  dataSubject: string
  dataTypes: string
  from: string
  to: string
  rule: string
  mustFix: boolean
}
interface Decision {
  id: string
  verdict: 'approved' | 'reverted'
  note: string
  by: string
  at: string
}
type Filter = 'all' | 'pending' | 'approved' | 'reverted' | 'critical'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'pending',  label: 'รอทบทวน' },
  { id: 'critical', label: 'กระทบสิทธิ ม.32' },
  { id: 'approved', label: 'อนุมัติแล้ว' },
  { id: 'reverted', label: 'ขอย้อนกลับ' },
  { id: 'all',      label: 'ทั้งหมด' },
]

export default function LawBasisReviewPage() {
  const [items, setItems] = useState<Item[]>([])
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('pending')
  const [dept, setDept] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/lawbasis-review')
      .then(async r => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.error ?? 'โหลดข้อมูลไม่สำเร็จ')
        return d
      })
      .then(d => { setItems(d.items); setDecisions(d.decisions ?? {}); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const depts = useMemo(
    () => [...new Set(items.map(i => i.dept))].sort((a, b) => a.localeCompare(b, 'th')),
    [items])

  const isCritical = (i: Item) => i.from === 'ม.24(3)' && i.to === 'ม.24(5)'

  const shown = useMemo(() => items.filter(i => {
    if (dept && i.dept !== dept) return false
    const v = decisions[i.id]?.verdict
    if (filter === 'pending') return !v
    if (filter === 'approved') return v === 'approved'
    if (filter === 'reverted') return v === 'reverted'
    if (filter === 'critical') return isCritical(i)
    return true
  }), [items, decisions, filter, dept])

  const stats = useMemo(() => {
    const a = Object.values(decisions).filter(d => d.verdict === 'approved').length
    const r = Object.values(decisions).filter(d => d.verdict === 'reverted').length
    return { total: items.length, approved: a, reverted: r, pending: items.length - a - r }
  }, [items, decisions])

  async function decide(id: string, verdict: 'approved' | 'reverted' | 'pending') {
    setSaving(id)
    const res = await fetch('/api/lawbasis-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, verdict, note }),
    })
    const d = await res.json()
    setSaving(null)
    if (!res.ok) { setError(d.error ?? 'บันทึกไม่สำเร็จ'); return }
    setDecisions(prev => {
      const next = { ...prev }
      if (verdict === 'pending') delete next[id]
      else next[id] = d.decision
      return next
    })
    setOpen(null)
    setNote('')
  }

  function exportReverted() {
    const rows = items
      .filter(i => decisions[i.id]?.verdict === 'reverted')
      .map(i => [i.id, i.dept, i.activity, i.to, i.from, decisions[i.id].note, decisions[i.id].by].join(','))
    const csv = 'id,dept,activity,current,revert_to,note,by\n' + rows.join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'lawbasis-revert-requests.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>
  if (error && !items.length) return <div className="p-6"><div className="sw-alert sw-alert-danger">{error}</div></div>

  return (
    <div className="p-6 max-w-5xl">

      {/* Header */}
      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        มาตรา 24 · Lawful Basis Review
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        ทบทวนการแก้ไขฐานกฎหมาย
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)' }}>
        ระบบแก้ไขฐานกฎหมายอัตโนมัติด้วยกติกา DPO ต้องทบทวนและอนุมัติทีละรายการก่อนถือเป็นฉบับทางการ
      </p>

      {/* Stat row */}
      <div className="grid grid-cols-4 mb-5" style={{ border: '1px solid var(--border)' }}>
        {[
          { v: stats.total,    l: 'รายการทั้งหมด', c: 'var(--text)' },
          { v: stats.pending,  l: 'รอทบทวน',       c: 'var(--accent)' },
          { v: stats.approved, l: 'อนุมัติแล้ว',    c: '#166534' },
          { v: stats.reverted, l: 'ขอย้อนกลับ',    c: '#92400e' },
        ].map((s, i) => (
          <div key={s.l} style={{ padding: '14px 16px', borderLeft: i > 0 ? '1px solid var(--border)' : undefined }}>
            <p className="text-[26px] font-bold leading-none" style={{ color: s.c, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.04em' }}>
              {s.v}
            </p>
            <p className="text-[10px] mt-1.5 font-medium uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>{s.l}</p>
          </div>
        ))}
      </div>

      {/* Progress */}
      <div className="h-1 mb-6 overflow-hidden" style={{ background: 'var(--bg-muted)' }}>
        <div style={{ width: `${((stats.approved + stats.reverted) / stats.total) * 100}%`, height: '100%', background: 'var(--text)' }} />
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {FILTERS.map(f => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className="px-3 py-1.5 text-[11px] font-semibold transition-colors"
            style={{
              border: '1px solid var(--border)',
              background: filter === f.id ? 'var(--text)' : 'var(--bg)',
              color: filter === f.id ? 'var(--bg)' : 'var(--text-muted)',
            }}
          >
            {f.label}
          </button>
        ))}
        <select
          value={dept}
          onChange={e => setDept(e.target.value)}
          className="sw-input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '11px' }}
        >
          <option value="">ทุกแผนก</option>
          {depts.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <button
          onClick={exportReverted}
          disabled={!stats.reverted}
          className="ml-auto px-3 py-1.5 text-[11px] font-semibold disabled:opacity-30"
          style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}
        >
          ส่งออกรายการขอย้อนกลับ ({stats.reverted})
        </button>
      </div>

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      <p className="text-[11px] mb-3" style={{ color: 'var(--text-faint)' }}>
        แสดง {shown.length} รายการ
      </p>

      {/* List */}
      <div style={{ borderTop: '1px solid var(--border)' }}>
        {shown.map(i => {
          const d = decisions[i.id]
          const critical = isCritical(i)
          const isOpen = open === i.id
          return (
            <div key={i.id} style={{ borderBottom: '1px solid var(--border)' }}>

              <button
                onClick={() => { setOpen(isOpen ? null : i.id); setNote(d?.note ?? '') }}
                className="w-full text-left"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '78px 1fr 190px 96px',
                  gap: '12px',
                  padding: '12px 14px',
                  borderLeft: critical ? '3px solid var(--accent)' : '3px solid transparent',
                  background: isOpen ? 'var(--bg-subtle)' : 'var(--bg)',
                  alignItems: 'center',
                }}
              >
                <span className="text-[10px] font-mono" style={{ color: 'var(--text-faint)' }}>{i.id}</span>

                <span>
                  <span className="block text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{i.activity}</span>
                  <span className="block text-[11px] mt-0.5" style={{ color: 'var(--text-faint)' }}>{i.dept}</span>
                </span>

                <span className="text-[11px] flex items-center gap-1.5">
                  <span style={{ color: basisColor(i.from), textDecoration: 'line-through', opacity: 0.6 }}>{i.from}</span>
                  <span style={{ color: 'var(--text-faint)' }}>→</span>
                  <span className="font-bold" style={{ color: basisColor(i.to) }}>{i.to}</span>
                </span>

                <span className="text-[10px] font-bold uppercase tracking-wider text-right"
                  style={{ color: d ? (d.verdict === 'approved' ? '#166534' : '#92400e') : 'var(--text-faint)' }}>
                  {d ? (d.verdict === 'approved' ? 'อนุมัติ' : 'ย้อนกลับ') : 'รอทบทวน'}
                </span>
              </button>

              {isOpen && (
                <div style={{ padding: '4px 14px 18px 17px', background: 'var(--bg-subtle)' }}>

                  <div className="grid grid-cols-2 gap-x-8 gap-y-3 mb-4 text-[12px]">
                    {[
                      ['วัตถุประสงค์', i.purpose],
                      ['เจ้าของข้อมูล', i.dataSubject || '—'],
                      ['ประเภทข้อมูล', i.dataTypes || '—'],
                      ['กติกาที่ใช้', i.rule],
                      ['ฐานเดิม', `${i.from} — ${basisShort(i.from)}`],
                      ['ฐานใหม่', `${i.to} — ${basisShort(i.to)}`],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>{k}</p>
                        <p style={{ color: 'var(--text)', lineHeight: 1.55 }}>{v}</p>
                      </div>
                    ))}
                  </div>

                  {critical && (
                    <div className="sw-alert sw-alert-warn text-[11px] mb-4">
                      รายการนี้ย้ายจากฐานสัญญาเป็นฐานประโยชน์โดยชอบ ทำให้เจ้าของข้อมูลใช้สิทธิคัดค้านตาม ม.32 ได้
                      และต้องจัดทำเอกสาร LIA ประกอบ
                    </div>
                  )}

                  <textarea
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    placeholder="บันทึกเหตุผลการทบทวน (ไม่บังคับ)"
                    rows={2}
                    className="sw-input mb-3"
                    style={{ fontSize: '12px', resize: 'vertical' }}
                  />

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => decide(i.id, 'approved')}
                      disabled={saving === i.id}
                      className="px-4 py-2 text-[12px] font-bold disabled:opacity-40"
                      style={{ background: 'var(--text)', color: 'var(--bg)' }}
                    >
                      {saving === i.id ? 'กำลังบันทึก…' : 'อนุมัติการแก้ไข'}
                    </button>
                    <button
                      onClick={() => decide(i.id, 'reverted')}
                      disabled={saving === i.id}
                      className="px-4 py-2 text-[12px] font-semibold disabled:opacity-40"
                      style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
                    >
                      ขอย้อนกลับเป็น {i.from}
                    </button>
                    {d && (
                      <button
                        onClick={() => decide(i.id, 'pending')}
                        disabled={saving === i.id}
                        className="px-3 py-2 text-[11px] disabled:opacity-40"
                        style={{ color: 'var(--text-faint)' }}
                      >
                        ล้างผลการทบทวน
                      </button>
                    )}
                    {d && (
                      <span className="ml-auto text-[10px]" style={{ color: 'var(--text-faint)' }}>
                        {d.by} · {new Date(d.at).toLocaleString('th-TH')}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
        {!shown.length && (
          <p className="py-10 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>
            ไม่มีรายการในเงื่อนไขนี้
          </p>
        )}
      </div>

      <p className="text-[11px] mt-5" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
        หมายเหตุ: ผลการทบทวนถูกบันทึกไว้ในระบบ การกด &ldquo;ขอย้อนกลับ&rdquo; ยังไม่เปลี่ยนข้อมูลใน RoPA ทันที
        ให้ส่งออกไฟล์รายการขอย้อนกลับเพื่อให้ผู้ดูแลระบบนำไปปรับฐานข้อมูลกลางอีกครั้ง
      </p>
    </div>
  )
}
