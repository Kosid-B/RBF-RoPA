'use client'

import { useEffect, useMemo, useState } from 'react'

const ACTION_LABEL: Record<string, string> = {
  'auth.register':    'ลงทะเบียนผู้ใช้ใหม่',
  'user.role_change': 'เปลี่ยนสิทธิ์ผู้ใช้',
  'user.delete':      'ลบบัญชีผู้ใช้',
  'ropa.assess':      'ประเมินกิจกรรมจากเอกสาร',
  'lawbasis.review':  'ทบทวนฐานกฎหมาย',
  'lia.stage_change': 'เปลี่ยนสถานะ LIA',
  'lia.ai_assess':    'ประเมิน LIA ด้วย AI',
  'lia.dispatch':     'อนุมัติและแจ้งผล LIA รายแผนก',
  'ropa.edit':        'พนักงานแก้ไขทะเบียน RoPA',
  'ropa.edit_revert': 'DPO ย้อนกลับการแก้ไข RoPA',
  'ropa.basis_decide':'DPO ตัดสินฐานกฎหมายที่ระบบเสนอ',
  'incident.report':  'พนักงานแจ้งเหตุข้อมูลรั่วไหล',
  'incident.update':  'ปรับสถานะเหตุข้อมูลรั่วไหล',
  'objection.create': 'รับคำคัดค้าน ม.32',
  'objection.decide': 'ตัดสินคำคัดค้าน ม.32',
  'lia.approve':      'อนุมัติ LIA',
  'export.download':  'ส่งออกข้อมูล',
}
const ACTION_COLOR: Record<string, string> = {
  'auth.register':    '#166534',
  'user.role_change': '#92400e',
  'user.delete':      'var(--accent)',
  'ropa.assess':      '#1d4ed8',
  'lawbasis.review':  '#6b21a8',
  'lia.stage_change': '#0f766e',
  'lia.ai_assess':    '#7c3aed',
  'lia.dispatch':     '#0369a1',
  'ropa.edit':        '#0f766e',
  'ropa.edit_revert': '#92400e',
  'ropa.basis_decide':'#6b21a8',
  'incident.report':  '#cc1e1e',
  'incident.update':  '#92400e',
  'objection.create': '#cc1e1e',
  'objection.decide': '#1d4ed8',
  'lia.approve':      '#166534',
  'export.download':  '#5a5a5a',
}

interface Entry {
  at: string; actor: string; action: string
  target: string; detail?: string; ip?: string
}

export default function AuditPage() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [action, setAction] = useState('')

  useEffect(() => {
    fetch('/api/audit')
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d })
      .then(d => { setEntries(d.entries ?? []); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const actions = useMemo(() => [...new Set(entries.map(e => e.action))], [entries])
  const shown = useMemo(() => entries.filter(e => !action || e.action === action), [entries, action])

  if (loading) return <div className="p-6 text-sm" style={{ color: 'var(--text-muted)' }}>กำลังโหลด…</div>
  if (error) return <div className="p-6"><div className="sw-alert sw-alert-danger">{error}</div></div>

  return (
    <div className="p-6 max-w-5xl">

      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        มาตรา 37(1) · Audit Trail
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        บันทึกการเข้าถึงและแก้ไขข้อมูล
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)' }}>
        บันทึกย้อนหลังตามประกาศกระทรวงดิจิทัลฯ เรื่องมาตรฐานการรักษาความมั่นคงปลอดภัยของข้อมูลส่วนบุคคล พ.ศ. 2563
      </p>

      <div className="flex items-center gap-2 mb-4">
        <select value={action} onChange={e => setAction(e.target.value)} className="sw-input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '11px' }}>
          <option value="">ทุกประเภท ({entries.length})</option>
          {actions.map(a => <option key={a} value={a}>{ACTION_LABEL[a] ?? a}</option>)}
        </select>
        <span className="text-[11px]" style={{ color: 'var(--text-faint)' }}>
          แสดง {shown.length} รายการล่าสุด · ระบบเก็บสูงสุด 5,000 รายการ
        </span>
      </div>

      <div style={{ border: '1px solid var(--border)' }}>
        <div style={{
          display: 'grid', gridTemplateColumns: '140px 190px 180px 1fr 96px',
          borderBottom: '1px solid var(--border-mid)', background: 'var(--bg-subtle)',
        }}>
          {['เวลา', 'ผู้กระทำ', 'การกระทำ', 'เป้าหมาย / รายละเอียด', 'ต้นทาง'].map(h => (
            <div key={h} className="px-3 py-2 text-[9px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--text-faint)' }}>{h}</div>
          ))}
        </div>

        {shown.map((e, i) => (
          <div key={`${e.at}-${i}`} style={{
            display: 'grid', gridTemplateColumns: '140px 190px 180px 1fr 96px',
            borderTop: i > 0 ? '1px solid var(--border)' : undefined,
          }}>
            <div className="px-3 py-2 text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
              {new Date(e.at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}
            </div>
            <div className="px-3 py-2 text-[11px] truncate" style={{ color: 'var(--text)' }}>{e.actor}</div>
            <div className="px-3 py-2 text-[11px] font-semibold" style={{ color: ACTION_COLOR[e.action] ?? 'var(--text)' }}>
              {ACTION_LABEL[e.action] ?? e.action}
            </div>
            <div className="px-3 py-2 text-[11px]" style={{ color: 'var(--text)' }}>
              {e.target}
              {e.detail && <span style={{ color: 'var(--text-faint)' }}> · {e.detail}</span>}
            </div>
            <div className="px-3 py-2 text-[10px] font-mono" style={{ color: 'var(--text-faint)' }}>{e.ip ?? '—'}</div>
          </div>
        ))}

        {!shown.length && (
          <p className="py-10 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>
            ยังไม่มีบันทึกในเงื่อนไขนี้
          </p>
        )}
      </div>

      <p className="text-[11px] mt-5" style={{ color: 'var(--text-faint)', lineHeight: 1.65 }}>
        ตามหลักเก็บเท่าที่จำเป็น ม.22 ระบบบันทึกเฉพาะอีเมลผู้กระทำ ประเภทการกระทำ และเป้าหมาย
        ไม่บันทึกเนื้อหาข้อมูลส่วนบุคคลที่ถูกเข้าถึง และเก็บหมายเลขไอพีแบบตัดท่อนสุดท้ายออก
        เพื่อสืบหาต้นทางได้โดยไม่ระบุตัวบุคคลแม่นยำเกินความจำเป็น
      </p>
    </div>
  )
}
