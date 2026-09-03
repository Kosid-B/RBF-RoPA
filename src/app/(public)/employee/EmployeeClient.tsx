'use client'

import { useMemo, useState } from 'react'

const CATEGORIES = [
  'เอกสารสูญหายหรือถูกนำออกนอกบริษัท',
  'ส่งข้อมูลผิดคนหรือผิดช่องทาง',
  'อุปกรณ์สูญหายหรือถูกขโมย',
  'บัญชีผู้ใช้ถูกเข้าถึงโดยผู้อื่น',
  'มัลแวร์หรือการเรียกค่าไถ่ข้อมูล',
  'บุคคลภายนอกเข้าถึงข้อมูลโดยไม่มีสิทธิ',
  'ผู้ให้บริการภายนอกทำข้อมูลรั่วไหล',
  'อื่น ๆ',
]

interface Activity {
  id: string; dept: string; activity: string; purpose: string
  dataTypes: string; recipients: string; retention: string
  basis: string; lawDoc: string; sensitive: boolean; sensitiveType: string
}
interface Notice {
  purposes: string[]; dataTypes: string[]; sensitiveTypes: string[]
  recipients: string[]; retentions: string[]
  bases: [string, number][]; laws: string[]; foreignLaws: string[]
  depts: string[]; total: number; sensitiveCount: number
}

type Tab = 'notice' | 'ropa' | 'edit' | 'article' | 'incident'

interface ArticleRow {
  id: string; title: string; summary: string; body: string
  publishedAt: string | null
  rating: { average: number; count: number }
  myRating: number | null
}

/** ช่องที่เจ้าของกิจกรรมแก้ไขได้ ฐานกฎหมายไม่อยู่ในรายการเพราะเป็นดุลพินิจของ DPO ตาม ม.41 */
const EDIT_FIELDS = [
  ['purpose', 'วัตถุประสงค์'],
  ['dataSubject', 'เจ้าของข้อมูล'],
  ['dataTypes', 'ประเภทข้อมูลที่เก็บ'],
  ['recipients', 'ผู้รับข้อมูล'],
  ['retention', 'ระยะเวลาเก็บ'],
  ['securityMeasures', 'มาตรการรักษาความมั่นคงปลอดภัย'],
  ['storageLocation', 'สถานที่จัดเก็บ'],
] as const
type EditField = typeof EDIT_FIELDS[number][0]

interface MyActivity {
  id: string; dept: string; activity: string; basis: string
  sensitive: boolean; edited: boolean
  purpose: string; dataSubject: string; dataTypes: string
  recipients: string; retention: string; securityMeasures: string; storageLocation: string
}

export default function EmployeeClient() {
  const [code, setCode] = useState('')
  const [token, setToken] = useState('')
  const [me, setMe] = useState<{ name: string; dept: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const [tab, setTab] = useState<Tab>('notice')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [acts, setActs] = useState<Activity[]>([])
  const [myDept, setMyDept] = useState<MyActivity[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState<Record<string, string>>({})
  const [savedMsg, setSavedMsg] = useState('')
  const [access, setAccess] = useState<{ label: string; canEdit: boolean } | null>(null)
  const [articles, setArticles] = useState<ArticleRow[]>([])
  const [openArticle, setOpenArticle] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [deptFilter, setDeptFilter] = useState('')

  // ฟอร์มแจ้งเหตุ
  const [cat, setCat] = useState('')
  const [desc, setDesc] = useState('')
  const [when, setWhen] = useState('')
  const [scope, setScope] = useState('')
  const [reported, setReported] = useState<{ id: string; notice: string } | null>(null)

  async function verify() {
    setBusy(true); setError('')
    try {
      // track:false เพราะการเข้าหน้านี้ไม่ใช่การเปิดอ่านประกาศเพื่อบันทึกหลักฐานตาม ม.23
      const r = await fetch('/api/awareness/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: code, track: false }),
      })
      const d = await r.json()
      if (!r.ok || !d.ok) { setError(d.error ?? 'ยืนยันตัวตนไม่สำเร็จ'); return }
      setToken(d.token); setMe({ name: d.name, dept: d.dept })

      const p = await fetch('/api/employee/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: d.token }),
      })
      // ดึงบทความพร้อมคะแนนของผู้ใช้รายนี้ ใช้โทเคนเดียวกับบริการอื่น
      fetch(`/api/articles?token=${encodeURIComponent(d.token)}`)
        .then(r => r.json())
        .then(ad => setArticles(ad.articles ?? []))
        .catch(() => { /* บทความไม่ใช่ส่วนหลักของหน้านี้ ถ้าโหลดไม่ได้ให้ใช้ส่วนอื่นต่อได้ */ })

      const pd = await p.json()
      if (p.ok && pd.ok) {
        setNotice(pd.notice); setActs(pd.activities)
        setMyDept(pd.myDept ?? []); setAccess(pd.access ?? null)
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function openEdit(a: MyActivity) {
    setEditing(a.id)
    setSavedMsg('')
    setForm(Object.fromEntries(EDIT_FIELDS.map(([k]) => [k, a[k as EditField]])))
  }

  async function saveEdit(id: string) {
    setBusy(true); setError(''); setSavedMsg('')
    try {
      const r = await fetch('/api/employee/ropa-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, id, patch: form }),
      })
      const d = await r.json()
      if (!r.ok || !d.ok) { setError(d.error ?? 'บันทึกไม่สำเร็จ'); return }
      setMyDept(p => p.map(a => (a.id === id ? { ...a, ...form, edited: true } as MyActivity : a)))
      setSavedMsg(d.notice ?? 'บันทึกแล้ว')
      setEditing(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function rate(articleId: string, stars: number) {
    setError('')
    try {
      const r = await fetch('/api/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, articleId, stars }),
      })
      const d = await r.json()
      if (!r.ok || !d.ok) { setError(d.error ?? 'ให้คะแนนไม่สำเร็จ'); return }
      setArticles(p => p.map(a => (a.id === articleId ? { ...a, myRating: stars, rating: d.rating } : a)))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function report() {
    setBusy(true); setError('')
    try {
      const r = await fetch('/api/employee/incident', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, category: cat, description: desc, discoveredAt: when, affectedScope: scope, dept: me?.dept }),
      })
      const d = await r.json()
      if (!r.ok || !d.ok) { setError(d.error ?? 'แจ้งเหตุไม่สำเร็จ'); return }
      setReported({ id: d.id, notice: d.notice })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const shown = useMemo(() => acts.filter(a => {
    if (deptFilter && a.dept !== deptFilter) return false
    if (q && !(a.activity + a.dataTypes + a.purpose).toLowerCase().includes(q.toLowerCase())) return false
    return true
  }), [acts, q, deptFilter])

  /* ── ยังไม่ยืนยันตัวตน ── */
  if (!token) {
    return (
      <div className="max-w-lg mx-auto px-6 py-16">
        <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
          สำหรับพนักงาน R&amp;B Food Supply
        </p>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
          บริการคุ้มครองข้อมูลส่วนบุคคล
        </h1>
        <p className="text-sm mt-2 mb-6" style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
          ยืนยันด้วยรหัสพนักงานเพื่อเข้าดูประกาศความเป็นส่วนตัวของพนักงาน
          ดูว่าบริษัทเก็บและใช้ข้อมูลของท่านในกิจกรรมใดบ้าง อ่านและให้คะแนนบทความให้ความรู้
          และแจ้งเหตุการรั่วไหลของข้อมูล
        </p>

        <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
          รหัสพนักงาน หรืออีเมลบริษัท
        </p>
        <input
          value={code}
          onChange={e => setCode(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && code.trim().length >= 3) verify() }}
          placeholder="เช่น 10014400"
          className="sw-input" style={{ fontSize: '14px' }}
        />

        {error && <div className="sw-alert sw-alert-danger text-[12px] mt-3">{error}</div>}

        <button onClick={verify} disabled={busy || code.trim().length < 3}
          className="mt-4 px-5 py-2.5 text-[13px] font-bold disabled:opacity-35"
          style={{ background: 'var(--text)', color: 'var(--bg)' }}>
          {busy ? 'กำลังตรวจสอบ…' : 'ยืนยันตัวตน'}
        </button>

        <p className="text-[11.5px] mt-6" style={{ color: 'var(--text-faint)', lineHeight: 1.85 }}>
          รหัสพนักงานที่ท่านกรอกไม่ถูกบันทึกไว้ ระบบแปลงเป็นค่าอ้างอิงที่ย้อนกลับไม่ได้เพื่อเทียบกับทะเบียนเท่านั้น ·
          การยืนยันมีอายุ 2 ชั่วโมง · หากไม่พบรหัสของท่านในทะเบียน กรุณาติดต่อฝ่ายบุคคล ·
          สอบถามเพิ่มเติมที่ <span className="font-mono">dpo@rbsupply.co.th</span>
        </p>
      </div>
    )
  }

  /* ── ยืนยันแล้ว ── */
  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      <div className="flex items-baseline justify-between flex-wrap gap-2 mb-5">
        <div>
          <p className="text-[10px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--text-faint)' }}>
            บริการพนักงาน · {access?.label ?? 'ยืนยันตัวตนแล้ว'}
          </p>
          <h1 className="text-xl font-bold mt-1" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
            {me?.name} · {me?.dept}
          </h1>
        </div>
        <button onClick={() => { setToken(''); setMe(null); setCode(''); setReported(null) }}
          className="text-[11px]" style={{ color: 'var(--text-faint)' }}>
          ออกจากหน้านี้ →
        </button>
      </div>

      <div className="flex gap-px mb-5" style={{ background: 'var(--border)', border: '1px solid var(--border)' }}>
        {([
          ['notice', 'ประกาศความเป็นส่วนตัว', 'ม.23'],
          ['ropa', 'ข้อมูลของฉันที่บริษัทเก็บ', 'ม.39'],
          ['edit', 'แก้ไขทะเบียนของแผนก', 'ม.39'],
          ['article', 'บทความให้ความรู้', 'ข้อ 4(7)'],
          ['incident', 'แจ้งเหตุข้อมูลรั่วไหล', 'ม.37(4)'],
        ] as [Tab, string, string][]).map(([t, label, law]) => (
          <button key={t} onClick={() => setTab(t)}
            className="flex-1 px-4 py-2.5 text-left"
            style={{ background: tab === t ? 'var(--bg-subtle)' : 'var(--bg)' }}>
            <span className="block text-[12.5px] font-semibold"
              style={{ color: tab === t ? 'var(--text)' : 'var(--text-muted)' }}>{label}</span>
            <span className="block text-[9.5px] font-mono mt-0.5"
              style={{ color: tab === t ? 'var(--accent)' : 'var(--text-faint)' }}>{law}</span>
          </button>
        ))}
      </div>

      {error && <div className="sw-alert sw-alert-danger text-[12px] mb-4">{error}</div>}

      {/* ── ประกาศความเป็นส่วนตัว ── */}
      {tab === 'notice' && notice && (
        <div>
          <p className="text-sm mb-4" style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
            บริษัทประมวลผลข้อมูลส่วนบุคคลของพนักงานใน {notice.total} กิจกรรม
            ครอบคลุม {notice.depts.length} แผนก
            {notice.sensitiveCount > 0 && ` โดยมี ${notice.sensitiveCount} กิจกรรมที่เกี่ยวข้องกับข้อมูลอ่อนไหวตาม ม.26`}
          </p>

          <Section n="ม.23(1)" title="วัตถุประสงค์และฐานการประมวลผล">
            <div className="mb-3">
              {notice.bases.map(([b, n]) => (
                <span key={b} className="inline-block mr-2 mb-1.5 px-2 py-1 text-[11px]"
                  style={{ border: '1px solid var(--border-mid)', color: 'var(--text)' }}>
                  {b} · {n} กิจกรรม
                </span>
              ))}
            </div>
            <List items={notice.purposes} />
            {notice.laws.length > 0 && (
              <div className="mt-4 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
                  กฎหมายที่บริษัทต้องปฏิบัติตาม ({notice.laws.length} ฉบับ)
                </p>
                <ul className="text-[11.5px]" style={{ color: 'var(--text)', lineHeight: 1.85 }}>
                  {notice.laws.map((l, i) => (
                    <li key={i} className="flex gap-2" style={{ marginBottom: '3px' }}>
                      <span style={{ color: 'var(--text-faint)', flexShrink: 0 }}>·</span>
                      <span>{l}</span>
                    </li>
                  ))}
                </ul>
                {notice.foreignLaws.length > 0 && (
                  <p className="text-[10.5px] mt-2.5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
                    และกฎหมายต่างประเทศอีก {notice.foreignLaws.length} ฉบับ ที่ใช้กับบริษัทในกลุ่มที่จดทะเบียนในต่างประเทศ
                  </p>
                )}
                <p className="text-[10.5px] mt-2.5" style={{ color: 'var(--text-faint)', lineHeight: 1.7 }}>
                  รายการนี้แสดงเฉพาะกฎหมาย ไม่รวมสัญญา มาตรฐานการรับรอง และแบบฟอร์มภายใน
                  ซึ่งบันทึกไว้ในทะเบียนแยกต่างหาก
                </p>
              </div>
            )}
          </Section>

          <Section n="ม.23(3)" title="ประเภทข้อมูลที่เก็บและระยะเวลาเก็บ">
            <List items={notice.dataTypes} />
            {notice.sensitiveTypes.length > 0 && (
              <div className="sw-alert sw-alert-warn text-[11.5px] mt-3">
                ข้อมูลอ่อนไหวที่บริษัทเก็บ: {notice.sensitiveTypes.join(' · ')}
                — ข้อมูลกลุ่มนี้ต้องมีฐานตาม ม.26 และมีมาตรการคุ้มครองเข้มกว่าข้อมูลทั่วไป
              </div>
            )}
            <p className="text-[11.5px] mt-3" style={{ color: 'var(--text-muted)', lineHeight: 1.75 }}>
              ระยะเวลาเก็บแตกต่างกันตามกิจกรรม เช่น {notice.retentions.slice(0, 6).join(' · ')}
              {notice.retentions.length > 6 && ' และอื่น ๆ'} — ดูรายกิจกรรมได้ที่แท็บถัดไป
            </p>
          </Section>

          <Section n="ม.23(4)" title="ผู้ที่อาจได้รับข้อมูลของท่าน">
            <List items={notice.recipients} />
          </Section>

          <Section n="ม.23(5)" title="สิทธิของท่านและช่องทางติดต่อ">
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[12px]" style={{ color: 'var(--text)' }}>
              {[
                ['ม.30', 'ขอเข้าถึงและขอรับสำเนา'], ['ม.31', 'ขอให้โอนย้ายข้อมูล'],
                ['ม.32', 'คัดค้านการประมวลผล'], ['ม.33', 'ขอให้ลบหรือทำลาย'],
                ['ม.34', 'ขอให้ระงับการใช้'], ['ม.35', 'ขอให้แก้ไขให้ถูกต้อง'],
                ['ม.73', 'ร้องเรียนต่อคณะกรรมการ'], ['ม.19', 'ถอนความยินยอมที่เคยให้ไว้'],
              ].map(([law, t]) => (
                <span key={law}>
                  <span className="font-mono text-[10px] mr-1.5" style={{ color: 'var(--accent)' }}>{law}</span>{t}
                </span>
              ))}
            </div>
            <p className="text-[11.5px] mt-3" style={{ color: 'var(--text-muted)', lineHeight: 1.75 }}>
              ใช้สิทธิคัดค้านตาม ม.32 ได้ที่หน้า <a href="/objection" style={{ color: 'var(--accent)', fontWeight: 600 }}>คัดค้านการประมวลผล</a>
              {' '}· สิทธิอื่นติดต่อเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคล โฆษิต แก้วเต่า
              {' '}<span className="font-mono">dpo@rbsupply.co.th</span>
            </p>
          </Section>
        </div>
      )}

      {/* ── RoPA ของพนักงาน ── */}
      {tab === 'ropa' && (
        <div>
          <p className="text-sm mb-3" style={{ color: 'var(--text-muted)', lineHeight: 1.75 }}>
            รายการกิจกรรมที่บริษัทประมวลผลข้อมูลของพนักงาน คัดจากบันทึกรายการประมวลผลตาม ม.39
            แสดงเฉพาะกิจกรรมที่เจ้าของข้อมูลเป็นพนักงาน
          </p>
          <div className="flex flex-wrap gap-2 mb-3">
            <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)}
              className="sw-input" style={{ width: 'auto', fontSize: '12px', padding: '6px 10px' }}>
              <option value="">ทุกแผนก ({acts.length} กิจกรรม)</option>
              {notice?.depts.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหา เช่น สุขภาพ เงินเดือน"
              className="sw-input" style={{ width: 'auto', minWidth: '200px', fontSize: '12px', padding: '6px 10px' }} />
            <span className="text-[11px] self-center" style={{ color: 'var(--text-faint)' }}>
              แสดง {shown.length} รายการ
            </span>
          </div>

          <div style={{ borderTop: '1px solid var(--border)' }}>
            {shown.map(a => (
              <div key={a.id} className="py-3" style={{ borderBottom: '1px solid var(--border)' }}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>
                    {a.activity}
                    {a.sensitive && (
                      <span className="ml-2 text-[9.5px] font-bold px-1.5 py-0.5"
                        style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}>
                        อ่อนไหว{a.sensitiveType ? ` · ${a.sensitiveType}` : ''}
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-faint)' }}>
                    {a.dept} · {a.basis}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-1 mt-1.5 text-[11.5px]" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
                  <span><b style={{ color: 'var(--text)' }}>วัตถุประสงค์</b> {a.purpose || 'ไม่ได้ระบุ'}</span>
                  <span><b style={{ color: 'var(--text)' }}>ข้อมูลที่เก็บ</b> {a.dataTypes || 'ไม่ได้ระบุ'}</span>
                  <span><b style={{ color: 'var(--text)' }}>ผู้รับข้อมูล</b> {a.recipients}</span>
                  <span><b style={{ color: 'var(--text)' }}>ระยะเวลาเก็บ</b> {a.retention}</span>
                </div>
              </div>
            ))}
            {!shown.length && (
              <p className="py-10 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>ไม่พบรายการที่ค้นหา</p>
            )}
          </div>
        </div>
      )}

      {/* ── แก้ไขทะเบียนของแผนก ── */}
      {tab === 'edit' && (
        <div>
          {!access?.canEdit ? (
            <div className="sw-alert sw-alert-warn text-[12px]" style={{ lineHeight: 1.75 }}>
              สิทธิ์ปัจจุบันของท่านคือ <b>ดูทะเบียนได้อย่างเดียว</b> เนื่องจากทะเบียนพนักงานยังไม่ได้ระบุหน่วยงานของท่าน
              ระบบจึงยังกำหนดขอบเขตไม่ได้ว่าท่านรับผิดชอบกิจกรรมใด
              เมื่อฝ่ายบุคคลหรือ DPO ระบุหน่วยงานในทะเบียนแล้ว ท่านจะแก้ไขทะเบียนของหน่วยงานตนเองได้ทันที
            </div>
          ) : (
            <>
              <p className="text-sm mb-3" style={{ color: 'var(--text-muted)', lineHeight: 1.75 }}>
                ท่านแก้ไขบันทึกรายการประมวลผลของหน่วยงาน <b style={{ color: 'var(--text)' }}>{me?.dept}</b> ได้
                {' '}{myDept.length} กิจกรรม การแก้ไขมีผลทันทีและถูกบันทึกไว้ให้ DPO สอบทานย้อนหลัง
              </p>
              <div className="sw-alert sw-alert-info text-[11.5px] mb-4" style={{ lineHeight: 1.75 }}>
                ทะเบียนนี้เป็นหลักฐานตามมาตรา 39 ที่ต้องพร้อมให้สำนักงานตรวจสอบ
                กรุณากรอกตามที่ปฏิบัติจริง มิใช่ตามที่ควรจะเป็น ·
                ฐานกฎหมายและการจัดประเภทข้อมูลอ่อนไหวแก้ที่นี่ไม่ได้ เป็นดุลพินิจของ DPO ตามมาตรา 41
              </div>

              {savedMsg && <div className="sw-alert sw-alert-success text-[12px] mb-4">{savedMsg}</div>}

              <div style={{ borderTop: '1px solid var(--border)' }}>
                {myDept.map(a => (
                  <div key={a.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <button onClick={() => (editing === a.id ? setEditing(null) : openEdit(a))}
                      className="w-full text-left py-3"
                      style={{ background: editing === a.id ? 'var(--bg-subtle)' : 'transparent' }}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>
                          {a.activity}
                          {a.sensitive && (
                            <span className="ml-2 text-[9.5px] font-bold px-1.5 py-0.5"
                              style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}>อ่อนไหว</span>
                          )}
                          {a.edited && (
                            <span className="ml-2 text-[9.5px] font-bold px-1.5 py-0.5"
                              style={{ border: '1px solid #0f766e', color: '#0f766e' }}>แก้ไขแล้ว</span>
                          )}
                        </span>
                        <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-faint)' }}>
                          {a.id} · {a.basis || '—'}
                        </span>
                      </div>
                      <p className="text-[11px] mt-1" style={{ color: 'var(--text-faint)', lineHeight: 1.6 }}>
                        {a.purpose || 'ยังไม่ระบุวัตถุประสงค์'}
                      </p>
                    </button>

                    {editing === a.id && (
                      <div className="pb-4">
                        {EDIT_FIELDS.map(([k, label]) => (
                          <div key={k} className="mb-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>
                              {label}
                            </p>
                            <textarea
                              value={form[k] ?? ''}
                              onChange={e => setForm(p => ({ ...p, [k]: e.target.value }))}
                              rows={k === 'purpose' || k === 'dataTypes' || k === 'securityMeasures' ? 2 : 1}
                              className="sw-input" style={{ fontSize: '12.5px', resize: 'vertical' }}
                            />
                          </div>
                        ))}
                        <div className="flex items-center gap-2">
                          <button onClick={() => saveEdit(a.id)} disabled={busy}
                            className="px-4 py-2 text-[12px] font-bold disabled:opacity-40"
                            style={{ background: 'var(--text)', color: 'var(--bg)' }}>
                            {busy ? 'กำลังบันทึก…' : 'บันทึกการแก้ไข'}
                          </button>
                          <button onClick={() => setEditing(null)}
                            className="text-[11px] ml-auto" style={{ color: 'var(--text-faint)' }}>ยกเลิก</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── บทความให้ความรู้ ── */}
      {tab === 'article' && (
        <div>
          <p className="text-sm mb-4" style={{ color: 'var(--text-muted)', lineHeight: 1.75 }}>
            บทความให้ความรู้ด้านการคุ้มครองข้อมูลส่วนบุคคล ผ่านการตรวจและอนุมัติโดยเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคลก่อนเผยแพร่
            ให้ดาว 1 ถึง 5 ตามความเห็นของท่าน เปลี่ยนใจได้ตลอดโดยกดดาวใหม่ทับ
          </p>

          {!articles.length && (
            <p className="py-10 text-center text-[12px]" style={{ color: 'var(--text-faint)' }}>
              ยังไม่มีบทความที่เผยแพร่
            </p>
          )}

          <div style={{ borderTop: articles.length ? '1px solid var(--border)' : 'none' }}>
            {articles.map(a => {
              const isOpen = openArticle === a.id
              return (
                <div key={a.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <button onClick={() => setOpenArticle(isOpen ? null : a.id)} className="w-full text-left py-3.5">
                    <p className="text-[14px] font-bold" style={{ color: 'var(--text)', lineHeight: 1.5 }}>{a.title}</p>
                    <p className="text-[12px] mt-1" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>{a.summary}</p>
                    <p className="text-[10.5px] mt-1.5" style={{ color: 'var(--text-faint)' }}>
                      {a.publishedAt ? new Date(a.publishedAt).toLocaleDateString('th-TH') : ''}
                      {a.rating.count > 0
                        ? ` · ${a.rating.average} ดาว จาก ${a.rating.count} คน`
                        : ' · ยังไม่มีผู้ให้คะแนน'}
                      {a.myRating ? ` · ท่านให้ ${a.myRating} ดาว` : ''}
                    </p>
                  </button>

                  {isOpen && (
                    <div className="pb-4">
                      <div className="text-[13px] mb-4" style={{ color: 'var(--text)', lineHeight: 1.9, whiteSpace: 'pre-wrap' }}>
                        {a.body}
                      </div>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                        ให้คะแนนบทความนี้
                      </p>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map(n => (
                          <button key={n} onClick={() => rate(a.id, n)}
                            aria-label={`ให้ ${n} ดาว`}
                            style={{
                              width: '30px', height: '30px', fontSize: '15px',
                              border: '1px solid var(--border-mid)',
                              background: (a.myRating ?? 0) >= n ? 'var(--text)' : 'var(--bg)',
                              color: (a.myRating ?? 0) >= n ? 'var(--bg)' : 'var(--text-faint)',
                            }}>
                            ★
                          </button>
                        ))}
                        {a.myRating && (
                          <span className="text-[11px] ml-2" style={{ color: 'var(--text-muted)' }}>
                            บันทึกคะแนนของท่านแล้ว
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <p className="text-[11px] mt-5" style={{ color: 'var(--text-faint)', lineHeight: 1.8 }}>
            ระบบเก็บคะแนนโดยไม่ทราบว่าเป็นของผู้ใด ใช้ค่าอ้างอิงเฉพาะบทความเพื่อกันการให้คะแนนซ้ำเท่านั้น
            จึงเชื่อมโยงกลับไปหาตัวผู้ให้คะแนนไม่ได้ · ผลรวมใช้ประเมินการมีส่วนร่วมด้าน PDPA ขององค์กร
            ตามข้อ 4(7) ของประกาศ คคส. พ.ศ. 2565
          </p>
        </div>
      )}

      {/* ── แจ้งเหตุรั่วไหล ── */}
      {tab === 'incident' && (
        reported ? (
          <div>
            <div className="sw-alert sw-alert-success text-[13px]" style={{ lineHeight: 1.8 }}>{reported.notice}</div>
            <p className="text-[13px] mt-4" style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
              เลขที่เรื่อง <span className="font-mono font-bold" style={{ color: 'var(--text)' }}>{reported.id}</span>
              {' '}โปรดเก็บไว้อ้างอิง
            </p>
            <button onClick={() => { setReported(null); setCat(''); setDesc(''); setWhen(''); setScope('') }}
              className="mt-4 px-4 py-2 text-[12px] font-semibold"
              style={{ border: '1px solid var(--border-mid)', color: 'var(--text-muted)' }}>
              แจ้งเหตุอื่นอีกครั้ง
            </button>
          </div>
        ) : (
          <div>
            <div className="sw-alert sw-alert-warn text-[12px] mb-4" style={{ lineHeight: 1.75 }}>
              หากพบว่าข้อมูลส่วนบุคคลรั่วไหล สูญหาย หรือถูกเข้าถึงโดยผู้ไม่มีสิทธิ ให้แจ้งทันทีโดยไม่ต้องรอตรวจสอบให้แน่ชัดก่อน
              เพราะกฎหมายให้เวลาบริษัทแจ้งสำนักงานเพียง 72 ชั่วโมงนับแต่ทราบเหตุ
              การแจ้งช้าทำให้บริษัทเสี่ยงต่อโทษปรับทางปกครอง
            </div>

            <Field label="ลักษณะของเหตุการณ์">
              <select value={cat} onChange={e => setCat(e.target.value)} className="sw-input" style={{ fontSize: '13px' }}>
                <option value="">— เลือก —</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>

            <Field label="เกิดขึ้นเมื่อใด หรือพบเมื่อใด">
              <input value={when} onChange={e => setWhen(e.target.value)}
                placeholder="เช่น เช้าวันนี้ประมาณ 9 โมง หรือ เมื่อวานตอนเย็น"
                className="sw-input" style={{ fontSize: '13px' }} />
            </Field>

            <Field label="ข้อมูลของใครและจำนวนเท่าใดที่อาจได้รับผลกระทบ">
              <input value={scope} onChange={e => setScope(e.target.value)}
                placeholder="เช่น เอกสารพนักงานประมาณ 20 คน หรือ ไม่ทราบจำนวน"
                className="sw-input" style={{ fontSize: '13px' }} />
            </Field>

            <Field label="อธิบายเหตุการณ์">
              <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={5}
                placeholder="เล่าตามที่ทราบ เช่น พบว่าแฟ้มประวัติพนักงานหายไปจากตู้เอกสาร ตรวจสอบแล้วไม่พบในห้อง"
                className="sw-input" style={{ fontSize: '13px', resize: 'vertical' }} />
            </Field>

            <button onClick={report} disabled={busy || !cat || desc.trim().length < 20}
              className="px-5 py-2.5 text-[13px] font-bold disabled:opacity-35"
              style={{ background: 'var(--accent)', color: '#fff' }}>
              {busy ? 'กำลังส่ง…' : 'แจ้งเหตุทันที'}
            </button>

            <p className="text-[11.5px] mt-5" style={{ color: 'var(--text-faint)', lineHeight: 1.85 }}>
              ระบบไม่บันทึกว่าท่านคือใคร เก็บเพียงค่าอ้างอิงที่ย้อนกลับไม่ได้และชื่อแผนก
              เพื่อให้ DPO สอบถามรายละเอียดเพิ่มเติมผ่านหัวหน้าแผนกได้ ·
              หากเหตุกำลังดำเนินอยู่ กรุณาโทรแจ้ง DPO ควบคู่ไปด้วย
            </p>
          </div>
        )
      )}
    </div>
  )
}

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5" style={{ border: '1px solid var(--border)' }}>
      <div className="px-4 py-2.5" style={{ background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border)' }}>
        <span className="text-[9.5px] font-mono mr-2" style={{ color: 'var(--accent)' }}>{n}</span>
        <span className="text-[12.5px] font-bold" style={{ color: 'var(--text)' }}>{title}</span>
      </div>
      <div className="px-4 py-3.5">{children}</div>
    </div>
  )
}

function List({ items }: { items: string[] }) {
  return (
    <div className="text-[11.5px]" style={{ color: 'var(--text)', columns: 2, columnGap: '28px', lineHeight: 1.8 }}>
      {items.map((x, i) => <div key={i} style={{ breakInside: 'avoid' }}>· {x}</div>)}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3.5">
      <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>{label}</p>
      {children}
    </div>
  )
}
