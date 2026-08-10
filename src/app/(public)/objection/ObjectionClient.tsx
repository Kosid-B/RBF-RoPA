'use client'

import { useMemo, useState } from 'react'

interface Item { id: string; dept: string; activity: string; purpose: string }

export default function ObjectionClient({ items }: { items: Item[] }) {
  const [dept, setDept] = useState('')
  const [activityId, setActivityId] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [reason, setReason] = useState('')
  const [keepContact, setKeepContact] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ id: string; notice: string } | null>(null)

  const depts = useMemo(
    () => [...new Set(items.map(i => i.dept))].sort((a, b) => a.localeCompare(b, 'th')), [items])
  const shown = useMemo(() => items.filter(i => !dept || i.dept === dept), [items, dept])
  const picked = items.find(i => i.id === activityId)

  async function submit() {
    setSending(true); setError('')
    try {
      const res = await fetch('/api/objections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activityId, identifier, reason, keepContact }),
      })
      const d = await res.json()
      if (!res.ok) { setError(d.error ?? 'ส่งคำคัดค้านไม่สำเร็จ'); return }
      setDone({ id: d.id, notice: d.notice })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSending(false)
    }
  }

  if (done) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-14">
        <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
          มาตรา 32 · สิทธิคัดค้าน
        </p>
        <h1 className="text-2xl font-bold mb-3" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
          รับคำคัดค้านของท่านแล้ว
        </h1>
        <div className="sw-alert sw-alert-success text-[13px] mb-4" style={{ lineHeight: 1.75 }}>
          {done.notice}
        </div>
        <p className="text-[13px]" style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
          เลขที่คำคัดค้าน <span className="font-mono font-bold" style={{ color: 'var(--text)' }}>{done.id}</span>
          {' '}โปรดเก็บไว้อ้างอิง หากต้องการสอบถามความคืบหน้า ติดต่อเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล
          ที่ <span className="font-mono">dpo@rbsupply.co.th</span>
        </p>
        <p className="text-[12px] mt-5" style={{ color: 'var(--text-faint)', lineHeight: 1.8 }}>
          ระบบเก็บเพียงค่าที่คำนวณจากอีเมลหรือเบอร์โทรของท่านแบบทางเดียว เพื่อกันการยื่นซ้ำเท่านั้น
          {keepContact
            ? ' และเก็บช่องทางติดต่อกลับตามที่ท่านอนุญาต'
            : ' โดยไม่ได้เก็บช่องทางติดต่อกลับ ผู้ควบคุมข้อมูลจึงอาจติดต่อกลับไม่ได้'}
        </p>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-14">
      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        มาตรา 32 · สิทธิคัดค้าน
      </p>
      <h1 className="text-2xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        คัดค้านการประมวลผลข้อมูลส่วนบุคคล
      </h1>
      <p className="text-sm mt-2 mb-6" style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
        ท่านมีสิทธิคัดค้านการเก็บรวบรวม ใช้ หรือเปิดเผยข้อมูลส่วนบุคคลของท่าน
        เมื่อบริษัทใช้ฐานประโยชน์โดยชอบด้วยกฎหมายตาม ม.24(5)
        เมื่อได้รับคำคัดค้าน <span style={{ color: 'var(--text)', fontWeight: 600 }}>บริษัทจะระงับการประมวลผลไว้ทันที</span>
        {' '}จนกว่าจะพิสูจน์ได้ว่ามีเหตุอันชอบด้วยกฎหมายที่สำคัญยิ่งกว่าสิทธิของท่าน
      </p>

      <div className="mb-4">
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
          1. เลือกกิจกรรมที่ต้องการคัดค้าน
        </p>
        <select value={dept} onChange={e => { setDept(e.target.value); setActivityId('') }}
          className="sw-input mb-2" style={{ fontSize: '13px' }}>
          <option value="">ทุกแผนก ({items.length} กิจกรรม)</option>
          {depts.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={activityId} onChange={e => setActivityId(e.target.value)}
          className="sw-input" style={{ fontSize: '13px' }}>
          <option value="">— เลือกกิจกรรม —</option>
          {shown.map(i => <option key={i.id} value={i.id}>{i.dept} · {i.activity}</option>)}
        </select>
        {picked && (
          <p className="text-[12px] mt-2 px-3 py-2" style={{ color: 'var(--text-muted)', background: 'var(--bg-subtle)', lineHeight: 1.7 }}>
            วัตถุประสงค์ที่บริษัทแจ้งไว้: {picked.purpose || 'ไม่ได้ระบุ'}
          </p>
        )}
      </div>

      <div className="mb-4">
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
          2. อีเมลหรือเบอร์โทรศัพท์ของท่าน
        </p>
        <input value={identifier} onChange={e => setIdentifier(e.target.value)}
          placeholder="เช่น somchai@rbsupply.co.th หรือ 0812345678"
          className="sw-input" style={{ fontSize: '13px' }} />
        <label className="flex items-start gap-2 text-[12px] mt-2" style={{ color: 'var(--text-muted)', cursor: 'pointer' }}>
          <input type="checkbox" checked={keepContact} onChange={e => setKeepContact(e.target.checked)} style={{ marginTop: '3px' }} />
          <span style={{ lineHeight: 1.65 }}>
            อนุญาตให้เก็บช่องทางนี้ไว้เพื่อแจ้งผลการพิจารณากลับ
            หากไม่อนุญาต ระบบจะเก็บเพียงค่าที่คำนวณแบบทางเดียวเพื่อกันการยื่นซ้ำ และบริษัทจะติดต่อกลับไม่ได้
          </span>
        </label>
      </div>

      <div className="mb-5">
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
          3. เหตุผลในการคัดค้าน
        </p>
        <textarea value={reason} onChange={e => setReason(e.target.value)} rows={4}
          placeholder="อธิบายว่าเหตุใดท่านจึงไม่ประสงค์ให้บริษัทประมวลผลข้อมูลของท่านในกิจกรรมนี้"
          className="sw-input" style={{ fontSize: '13px', resize: 'vertical' }} />
      </div>

      {error && <div className="sw-alert sw-alert-danger text-[12px] mb-4">{error}</div>}

      <button onClick={submit}
        disabled={sending || !activityId || identifier.trim().length < 6 || reason.trim().length < 10}
        className="px-5 py-2.5 text-[13px] font-bold disabled:opacity-35"
        style={{ background: 'var(--text)', color: 'var(--bg)' }}>
        {sending ? 'กำลังส่ง…' : 'ยื่นคำคัดค้าน'}
      </button>

      <p className="text-[11.5px] mt-6" style={{ color: 'var(--text-faint)', lineHeight: 1.8 }}>
        แบบฟอร์มนี้แสดงเฉพาะกิจกรรมที่ใช้ฐาน ม.24(5) เท่านั้น
        กิจกรรมที่บริษัททำตามหน้าที่ตามกฎหมายหรือตามสัญญา ใช้สิทธิคัดค้านด้วยเหตุนี้ไม่ได้
        แต่ท่านยังใช้สิทธิอื่นได้ เช่น ขอเข้าถึงตาม ม.30 ขอแก้ไขตาม ม.35 หรือร้องเรียนตาม ม.73
        โดยติดต่อ dpo@rbsupply.co.th
      </p>
    </div>
  )
}
