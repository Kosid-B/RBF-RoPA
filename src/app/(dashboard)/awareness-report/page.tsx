'use client'

import { useEffect, useMemo, useState } from 'react'

const QUALITY_LABEL = {
  complete: 'อ่านครบและรับทราบ',
  partial:  'อ่านบางส่วน',
  skimmed:  'เปิดผ่าน',
} as const
const QUALITY_COLOR = {
  complete: '#166534',
  partial:  '#92400e',
  skimmed:  'var(--accent)',
} as const

interface Rec {
  idHash: string; dept: string
  firstOpenedAt: string; lastActiveAt: string
  activeSeconds: number; maxScroll: number; opens: number
  acknowledgedAt: string | null
  quality: keyof typeof QUALITY_LABEL
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export default function AwarenessReportPage() {
  const [records, setRecords] = useState<Rec[]>([])
  const [rosterSize, setRosterSize] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dept, setDept] = useState('')
  const [csv, setCsv] = useState('')
  const [replace, setReplace] = useState(false)
  const [busy, setBusy] = useState(false)
  const [importMsg, setImportMsg] = useState('')

  async function load() {
    try {
      const r = await fetch('/api/awareness/roster')
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setRecords(d.records ?? [])
      setRosterSize(d.rosterSize ?? 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const depts = useMemo(
    () => [...new Set(records.map(r => r.dept))].sort((a, b) => a.localeCompare(b, 'th')), [records])
  const shown = useMemo(() => records.filter(r => !dept || r.dept === dept), [records, dept])

  const stats = useMemo(() => {
    const c = { complete: 0, partial: 0, skimmed: 0 }
    shown.forEach(r => c[r.quality]++)
    const totalSec = shown.reduce((s, r) => s + r.activeSeconds, 0)
    return {
      ...c,
      reached: shown.length,
      coverage: rosterSize ? Math.round((shown.length / rosterSize) * 100) : 0,
      avgSeconds: shown.length ? Math.round(totalSec / shown.length) : 0,
    }
  }, [shown, rosterSize])

  async function importRoster() {
    setBusy(true); setImportMsg(''); setError('')
    try {
      const r = await fetch('/api/awareness/roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv, replace }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setImportMsg(`นำเข้าสำเร็จ ${d.added} รายการ · ทะเบียนมีทั้งหมด ${d.rosterSize} รายการ` +
        (d.invalid?.length ? ` · ข้าม ${d.invalid.length} รายการที่รูปแบบไม่ถูกต้อง` : ''))
      setCsv('')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }

  function exportCsv() {
    const head = ['ค่าอ้างอิงพนักงาน', 'แผนก', 'เปิดครั้งแรก', 'ใช้งานล่าสุด', 'เวลาอ่าน(วินาที)', 'เลื่อนอ่าน(%)', 'จำนวนครั้ง', 'รับทราบเมื่อ', 'คุณภาพการอ่าน']
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const rows = shown.map(r => [
      r.idHash, r.dept,
      new Date(r.firstOpenedAt).toLocaleString('th-TH'),
      new Date(r.lastActiveAt).toLocaleString('th-TH'),
      String(r.activeSeconds), String(Math.round(r.maxScroll * 100)), String(r.opens),
      r.acknowledgedAt ? new Date(r.acknowledgedAt).toLocaleString('th-TH') : 'ยังไม่รับทราบ',
      QUALITY_LABEL[r.quality],
    ].map(esc).join(','))
    const url = URL.createObjectURL(new Blob(['﻿' + [head.join(','), ...rows].join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'pdpa-awareness-report.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>

  return (
    <div className="p-6 max-w-5xl">

      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        ม.23 · PDPA Awareness
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        รายงานการรับทราบนโยบาย
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)' }}>
        หลักฐานว่าบริษัทได้แจ้งพนักงานตาม ม.23 แล้ว พร้อมตัวชี้วัดคุณภาพการอ่านเพื่อประเมิน PDPA Awareness
      </p>

      {error && <div className="sw-alert sw-alert-danger mb-4 text-[12px]">{error}</div>}

      {/* สถิติ */}
      <div className="grid grid-cols-5 mb-5" style={{ border: '1px solid var(--border)' }}>
        {[
          { v: rosterSize, l: 'พนักงานในทะเบียน', c: 'var(--text)' },
          { v: `${stats.reached} (${stats.coverage}%)`, l: 'เข้าอ่านแล้ว', c: 'var(--text)' },
          { v: stats.complete, l: 'อ่านครบและรับทราบ', c: QUALITY_COLOR.complete },
          { v: stats.partial, l: 'อ่านบางส่วน', c: QUALITY_COLOR.partial },
          { v: fmt(stats.avgSeconds), l: 'เวลาอ่านเฉลี่ย', c: 'var(--text)' },
        ].map((s, i) => (
          <div key={s.l} style={{ padding: '14px 16px', borderLeft: i > 0 ? '1px solid var(--border)' : undefined }}>
            <p className="text-[20px] font-bold leading-none"
              style={{ color: s.c, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.04em' }}>{s.v}</p>
            <p className="text-[9px] mt-1.5 font-medium uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>{s.l}</p>
          </div>
        ))}
      </div>

      <p className="text-[11px] mb-5" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
        เกณฑ์ &ldquo;อ่านครบ&rdquo; คือ กดรับทราบ + อ่านอย่างน้อย 90 วินาที + เลื่อนอ่านอย่างน้อย 80% ของหน้า
        นับเฉพาะเวลาที่หน้าถูกเปิดและมองเห็นจริง ไม่นับเวลาที่สลับไปแท็บอื่น
      </p>

      {/* นำเข้าทะเบียน */}
      <details className="mb-6" style={{ border: '1px solid var(--border)' }}>
        <summary className="px-4 py-2.5 text-[12px] font-semibold cursor-pointer"
          style={{ color: 'var(--text)', background: 'var(--bg-subtle)' }}>
          นำเข้าทะเบียนพนักงาน ({rosterSize} รายการ)
        </summary>
        <div className="px-4 py-4">
          <p className="text-[11.5px] mb-2" style={{ color: 'var(--text-muted)', lineHeight: 1.65 }}>
            วางข้อมูลทีละบรรทัด รูปแบบ <span className="font-mono">อีเมลหรือรหัสพนักงาน,แผนก</span>
            {' '}รองรับเบอร์ทั้งรูปแบบ 0812345678 และ +66812345678
          </p>
          <div className="sw-alert sw-alert-info text-[11px] mb-3">
            ระบบเก็บเฉพาะค่าอ้างอิงที่แปลงจากอีเมลหรือรหัสพนักงานแล้วย้อนกลับไม่ได้ พร้อมแผนก
            อีเมล รหัสพนักงาน และชื่อ-นามสกุล ไม่ถูกบันทึกลงฐานข้อมูล ตามหลักเก็บเท่าที่จำเป็น ม.22 · หากคอลัมน์ชื่อถูกส่งมาในไฟล์นำเข้า ระบบจะไม่บันทึกไว้
          </div>
          <textarea value={csv} onChange={e => setCsv(e.target.value)} rows={6} className="sw-input mb-2"
            style={{ fontSize: '12px', fontFamily: 'monospace', resize: 'vertical' }}
            placeholder={'somchai@rbfoods.com,สมชาย ใจดี,HR\n0812345678,สมหญิง รักงาน,ผลิต'} />
          <label className="flex items-center gap-2 text-[11.5px] mb-3" style={{ color: 'var(--text-muted)' }}>
            <input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} />
            แทนที่ทะเบียนเดิมทั้งหมด (ไม่ติ๊ก = เพิ่มเข้าทะเบียนเดิม)
          </label>
          <button onClick={importRoster} disabled={busy || !csv.trim()}
            className="px-4 py-2 text-[12px] font-bold disabled:opacity-30"
            style={{ background: 'var(--text)', color: 'var(--bg)' }}>
            {busy ? 'กำลังนำเข้า…' : 'นำเข้าทะเบียน'}
          </button>
          {importMsg && <p className="text-[11.5px] mt-2" style={{ color: '#166534' }}>{importMsg}</p>}
        </div>
      </details>

      <div className="flex items-center gap-2 mb-3">
        <select value={dept} onChange={e => setDept(e.target.value)} className="sw-input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '11px' }}>
          <option value="">ทุกแผนก ({records.length})</option>
          {depts.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <button onClick={exportCsv} disabled={!shown.length}
          className="ml-auto px-3 py-1.5 text-[11px] font-semibold disabled:opacity-30"
          style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
          ส่งออก CSV
        </button>
      </div>

      <div style={{ border: '1px solid var(--border)', overflowX: 'auto' }}>
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 130px 88px 80px 70px 150px',
          borderBottom: '1px solid var(--border-mid)', background: 'var(--bg-subtle)', minWidth: '760px',
        }}>
          {['พนักงาน', 'แผนก', 'เวลาอ่าน', 'เลื่อนอ่าน', 'ครั้ง', 'ผลการอ่าน'].map(h => (
            <div key={h} className="px-3 py-2 text-[9px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-faint)' }}>{h}</div>
          ))}
        </div>
        {shown.map((r, i) => (
          <div key={r.idHash} style={{
            display: 'grid', gridTemplateColumns: '1fr 130px 88px 80px 70px 150px',
            borderTop: i > 0 ? '1px solid var(--border)' : undefined, minWidth: '760px',
          }}>
            <div className="px-3 py-2 text-[11px] font-mono" style={{ color: 'var(--text)' }}>{r.idHash.slice(0, 12)}</div>
            <div className="px-3 py-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>{r.dept}</div>
            <div className="px-3 py-2 text-[11px] font-mono" style={{ color: 'var(--text)' }}>{fmt(r.activeSeconds)}</div>
            <div className="px-3 py-2 text-[11px]" style={{ color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>
              {Math.round(r.maxScroll * 100)}%
            </div>
            <div className="px-3 py-2 text-[11px]" style={{ color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{r.opens}</div>
            <div className="px-3 py-2 text-[11px] font-semibold" style={{ color: QUALITY_COLOR[r.quality] }}>
              {QUALITY_LABEL[r.quality]}
            </div>
          </div>
        ))}
        {!shown.length && (
          <p className="py-10 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>
            ยังไม่มีพนักงานเข้าอ่าน — นำเข้าทะเบียนแล้วส่งลิงก์ /awareness ให้พนักงาน
          </p>
        )}
      </div>

      <p className="text-[11px] mt-5" style={{ color: 'var(--text-faint)', lineHeight: 1.65 }}>
        รายงานนี้เป็นการติดตามพฤติกรรมพนักงาน จึงต้องแจ้งให้ทราบก่อนเก็บ ซึ่งระบบแจ้งไว้ในหน้ายืนยันตัวตนแล้ว
        ใช้ฐาน ม.24(5) และพนักงานคัดค้านได้ตาม ม.32 · ควรใช้ผลนี้เพื่อวางแผนอบรม ไม่ใช่เพื่อประเมินผลงานรายบุคคล
      </p>
    </div>
  )
}
