'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'

const MIN_SECONDS = 90
const MIN_SCROLL = 0.8

interface Rating {
  count: number
  average: number
  distribution: [number, number, number, number, number]
}
interface Article {
  id: string
  title: string
  summary: string
  body: string
  law: string
  tags: string[]
  publishedAt: string | null
  rating: Rating
  myRating: number | null
}
interface Engagement {
  articleCount: number
  ratedCount: number
  totalVotes: number
  overallAverage: number
}

type Stage = 'gate' | 'reading'

export default function AwarenessClient({ noticeHtmlHref }: { noticeHtmlHref: string }) {
  const [stage, setStage] = useState<Stage>('gate')
  const [identifier, setIdentifier] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [token, setToken] = useState('')
  const [me, setMe] = useState<{ name: string; dept: string } | null>(null)

  const [seconds, setSeconds] = useState(0)
  const [scroll, setScroll] = useState(0)
  const [acked, setAcked] = useState(false)

  const [articles, setArticles] = useState<Article[]>([])
  const [engagement, setEngagement] = useState<Engagement | null>(null)

  const pendingRef = useRef(0)
  const scrollRef = useRef(0)
  const contentRef = useRef<HTMLDivElement>(null)

  const loadArticles = useCallback(async (t?: string) => {
    const r = await fetch(`/api/articles${t ? `?token=${encodeURIComponent(t)}` : ''}`)
    const d = await r.json()
    setArticles(d.articles ?? [])
    setEngagement(d.engagement ?? null)
  }, [])

  useEffect(() => { loadArticles() }, [loadArticles])

  // ── นับเวลาเฉพาะตอนที่หน้าถูกมองเห็นจริง ──
  useEffect(() => {
    if (stage !== 'reading') return
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      pendingRef.current += 1
      setSeconds(s => s + 1)
    }, 1000)
    return () => clearInterval(t)
  }, [stage])

  // ── วัดความลึกที่เลื่อนอ่าน ──
  useEffect(() => {
    if (stage !== 'reading') return
    function onScroll() {
      const el = contentRef.current
      if (!el) return
      const top = el.offsetTop
      const h = el.scrollHeight
      const seen = window.scrollY + window.innerHeight - top
      const ratio = Math.max(0, Math.min(1, h > 0 ? seen / h : 0))
      scrollRef.current = Math.max(scrollRef.current, ratio)
      setScroll(scrollRef.current)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [stage])

  // ── ส่งความคืบหน้าทุก 15 วินาที และตอนออกจากหน้า ──
  const flush = useCallback(async (acknowledge = false) => {
    const delta = pendingRef.current
    if (!token || (delta === 0 && !acknowledge)) return
    pendingRef.current = 0
    try {
      await fetch('/api/awareness/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ token, deltaSeconds: delta, scroll: scrollRef.current, acknowledge }),
      })
    } catch { pendingRef.current += delta }
  }, [token])

  useEffect(() => {
    if (stage !== 'reading') return
    const t = setInterval(() => { flush() }, 15000)
    const onHide = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', () => flush())
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
  }, [stage, flush])

  async function verify(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const r = await fetch('/api/awareness/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, subject: 'employee' }),
      })
      const d = await r.json()
      if (!d.ok) throw new Error(d.error)
      setToken(d.token)
      setMe({ name: d.name, dept: d.dept })
      setIdentifier('')          // ล้างทันที ไม่เก็บไว้ในหน่วยความจำหน้าเว็บ
      setStage('reading')
      loadArticles(d.token)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function acknowledge() {
    await flush(true)
    setAcked(true)
  }

  async function rate(articleId: string, stars: number) {
    const r = await fetch('/api/articles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, articleId, stars }),
    })
    const d = await r.json()
    if (d.ok) {
      setArticles(p => p.map(a => a.id === articleId ? { ...a, rating: d.rating, myRating: stars } : a))
      loadArticles(token)
    }
  }

  const done = acked && seconds >= MIN_SECONDS && scroll >= MIN_SCROLL

  // ══════════════ ประตูยืนยันตัวตน ══════════════
  if (stage === 'gate') {
    return (
      <div>
        <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-3" style={{ color: 'var(--text-faint)' }}>
          สำหรับพนักงาน R&amp;B Food Supply
        </p>
        <h1 className="font-bold mb-2" style={{ fontSize: '2.25rem', letterSpacing: '-0.04em', lineHeight: 1.08, color: 'var(--text)' }}>
          รับทราบนโยบาย<br />ความเป็นส่วนตัว
        </h1>
        <p className="text-[13px] mb-8" style={{ color: 'var(--text-muted)', lineHeight: 1.7, maxWidth: '520px' }}>
          บริษัทมีหน้าที่แจ้งให้ท่านทราบว่าเก็บข้อมูลอะไร เพื่ออะไร และท่านมีสิทธิอะไรบ้าง ตามมาตรา 23
          กรุณายืนยันว่าท่านเป็นพนักงานของบริษัทก่อนเข้าอ่าน
        </p>

        <form onSubmit={verify} style={{ maxWidth: '460px' }}>
          <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
            อีเมลบริษัท หรือเบอร์โทรศัพท์
          </label>
          <input
            value={identifier}
            onChange={e => setIdentifier(e.target.value)}
            placeholder="yourname@rbfoods.com หรือ 0812345678"
            required
            className="sw-input mb-3"
            style={{ fontSize: '14px' }}
          />
          <button type="submit" disabled={busy || !identifier.trim()}
            className="w-full py-3 text-[13px] font-bold disabled:opacity-30"
            style={{ background: 'var(--text)', color: 'var(--bg)' }}>
            {busy ? 'กำลังตรวจสอบ…' : 'ยืนยันและเข้าอ่าน'}
          </button>
        </form>

        {error && <div className="sw-alert sw-alert-danger mt-4 text-[12px]" style={{ maxWidth: '460px' }}>{error}</div>}

        {/* การแจ้งตาม ม.23 สำหรับกิจกรรมนี้เอง */}
        <div className="mt-8 px-4 py-3.5" style={{ border: '1px solid var(--border)', maxWidth: '640px' }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-faint)' }}>
            การประมวลผลข้อมูลของหน้านี้ · ม.23
          </p>
          <ul className="text-[11.5px]" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
            <li>— บริษัทบันทึกว่าท่านเปิดอ่านประกาศนี้เมื่อใด อ่านนานเท่าใด และกดรับทราบหรือยัง</li>
            <li>— วัตถุประสงค์: เป็นหลักฐานว่าบริษัทได้แจ้งท่านตาม ม.23 แล้ว และใช้ประเมินความเข้าใจ PDPA ในภาพรวม</li>
            <li>— ฐานกฎหมาย: ม.24(5) ประโยชน์โดยชอบด้วยกฎหมาย ท่านคัดค้านได้ตาม ม.32 โดยแจ้ง DPO</li>
            <li>— <span style={{ color: 'var(--text)', fontWeight: 600 }}>อีเมลและเบอร์โทรศัพท์ที่ท่านกรอกไม่ถูกบันทึกไว้</span> ระบบแปลงเป็นค่าอ้างอิงที่ย้อนกลับไม่ได้เพื่อใช้เทียบกับทะเบียนเท่านั้น</li>
            <li>— ไม่มีการเก็บหมายเลขไอพีหรือข้อมูลอุปกรณ์</li>
          </ul>
        </div>

        {/* บทความ + การมีส่วนร่วม (ดูได้โดยไม่ต้องยืนยัน) */}
        <ArticleSection
          articles={articles} engagement={engagement}
          canRate={false} onRate={() => {}}
        />
      </div>
    )
  }

  // ══════════════ หน้าอ่าน ══════════════
  return (
    <div>
      {/* แถบสถานะการอ่าน — ติดบนสุด */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 20,
        background: 'var(--bg)', borderBottom: '1px solid var(--border)',
        marginBottom: '28px', paddingBottom: '10px', paddingTop: '10px',
      }}>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{me?.name}</span>
            <span style={{ color: 'var(--text-faint)' }}> · {me?.dept}</span>
          </p>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
            อ่านแล้ว {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} นาที
            <span style={{ color: 'var(--border-mid)', margin: '0 8px' }}>|</span>
            เลื่อนอ่าน {Math.round(scroll * 100)}%
          </p>
        </div>
        <div className="h-1 overflow-hidden" style={{ background: 'var(--bg-muted)' }}>
          <div style={{
            width: `${Math.min(100, (seconds / MIN_SECONDS) * 50 + scroll * 50)}%`,
            height: '100%',
            background: done ? '#166534' : 'var(--text)',
            transition: 'width .3s',
          }} />
        </div>
      </div>

      <div ref={contentRef}>
        <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-3" style={{ color: 'var(--text-faint)' }}>
          ม.23 · PDPA 2562
        </p>
        <h1 className="font-bold mb-6" style={{ fontSize: '2rem', letterSpacing: '-0.04em', lineHeight: 1.1, color: 'var(--text)' }}>
          นโยบายความเป็นส่วนตัวสำหรับพนักงาน
        </h1>

        <iframe
          src={noticeHtmlHref}
          title="นโยบายความเป็นส่วนตัว"
          style={{
            width: '100%', height: '78vh',
            border: '1px solid var(--border)', background: 'var(--bg)',
          }}
        />
        <p className="text-[11px] mt-2 mb-8" style={{ color: 'var(--text-faint)' }}>
          เลื่อนอ่านภายในกรอบด้านบนจนครบ แล้วเลื่อนหน้านี้ลงมากดรับทราบ ·{' '}
          <Link href="/public/privacy-notice?subject=employee" target="_blank"
            style={{ color: 'var(--text-muted)', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
            เปิดในแท็บใหม่
          </Link>
        </p>
      </div>

      {/* ปุ่มรับทราบ */}
      <div className="px-5 py-4 mb-10" style={{
        border: `1px solid ${done ? '#166534' : 'var(--border-mid)'}`,
        background: done ? 'var(--success-bg)' : 'var(--bg-subtle)',
      }}>
        {acked ? (
          <div>
            <p className="text-[13px] font-bold mb-1" style={{ color: '#166534' }}>
              บันทึกการรับทราบเรียบร้อยแล้ว
            </p>
            <p className="text-[11.5px]" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
              {seconds < MIN_SECONDS || scroll < MIN_SCROLL
                ? 'ระบบบันทึกไว้แล้ว แต่ยังไม่ถึงเกณฑ์อ่านครบ (อย่างน้อย 90 วินาที และเลื่อนอ่าน 80%) ท่านอ่านต่อได้ ระบบจะปรับสถานะให้อัตโนมัติ'
                : 'ท่านอ่านครบตามเกณฑ์แล้ว ขอบคุณที่ให้ความสำคัญกับการคุ้มครองข้อมูลส่วนบุคคล'}
            </p>
          </div>
        ) : (
          <>
            <p className="text-[12.5px] mb-3" style={{ color: 'var(--text)', lineHeight: 1.6 }}>
              ข้าพเจ้าได้อ่านและรับทราบนโยบายความเป็นส่วนตัวฉบับนี้แล้ว
            </p>
            <button onClick={acknowledge}
              className="px-5 py-2.5 text-[13px] font-bold"
              style={{ background: 'var(--text)', color: 'var(--bg)' }}>
              กดเพื่อรับทราบ
            </button>
            <p className="text-[10.5px] mt-2" style={{ color: 'var(--text-faint)' }}>
              การกดรับทราบเป็นการยืนยันว่าบริษัทได้แจ้งท่านตาม ม.23 แล้ว มิใช่การให้ความยินยอมตาม ม.19
            </p>
          </>
        )}
      </div>

      <ArticleSection
        articles={articles} engagement={engagement}
        canRate onRate={rate}
      />
    </div>
  )
}

// ══════════════ บทความและการมีส่วนร่วม ══════════════

function Stars({ value, onPick, size = 18 }: { value: number; onPick?: (n: number) => void; size?: number }) {
  return (
    <span style={{ display: 'inline-flex', gap: '2px' }}>
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          onClick={onPick ? () => onPick(n) : undefined}
          disabled={!onPick}
          aria-label={`ให้ ${n} ดาว`}
          style={{
            fontSize: `${size}px`, lineHeight: 1,
            color: n <= value ? '#d97706' : 'var(--border-mid)',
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

function ArticleSection({
  articles, engagement, canRate, onRate,
}: {
  articles: Article[]
  engagement: Engagement | null
  canRate: boolean
  onRate: (id: string, stars: number) => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)

  if (!articles.length) {
    return (
      <div className="mt-12 pt-8" style={{ borderTop: '1px solid var(--border)' }}>
        <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-3" style={{ color: 'var(--text-faint)' }}>
          บทความให้ความรู้
        </p>
        <p className="text-[12px]" style={{ color: 'var(--text-faint)' }}>
          ยังไม่มีบทความที่เผยแพร่ ระบบจะจัดทำบทความใหม่ทุกสัปดาห์หลัง DPO อนุมัติ
        </p>
      </div>
    )
  }

  return (
    <div className="mt-12 pt-8" style={{ borderTop: '1px solid var(--border)' }}>
      <div className="flex items-end justify-between mb-5">
        <div>
          <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
            บทความให้ความรู้ · อัปเดตทุกสัปดาห์
          </p>
          <h2 className="font-bold" style={{ fontSize: '1.5rem', letterSpacing: '-0.03em', color: 'var(--text)' }}>
            รู้ทัน PDPA
          </h2>
        </div>
        {engagement && engagement.totalVotes > 0 && (
          <div className="text-right">
            <Stars value={Math.round(engagement.overallAverage)} size={15} />
            <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
              <span style={{ fontWeight: 700, color: 'var(--text)' }}>{engagement.overallAverage}</span> / 5
              <span style={{ color: 'var(--border-mid)', margin: '0 6px' }}>·</span>
              {engagement.totalVotes} เสียง
            </p>
          </div>
        )}
      </div>

      {/* สรุปการมีส่วนร่วม */}
      {engagement && (
        <div className="grid grid-cols-3 mb-6" style={{ border: '1px solid var(--border)' }}>
          {[
            { v: engagement.articleCount, l: 'บทความที่เผยแพร่' },
            { v: engagement.totalVotes, l: 'จำนวนผู้ให้คะแนน' },
            { v: engagement.overallAverage || '—', l: 'คะแนนเฉลี่ยรวม' },
          ].map((s, i) => (
            <div key={s.l} style={{ padding: '14px 16px', borderLeft: i > 0 ? '1px solid var(--border)' : undefined }}>
              <p className="text-[22px] font-bold leading-none"
                style={{ color: 'var(--text)', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.04em' }}>
                {s.v}
              </p>
              <p className="text-[9.5px] mt-1.5 font-medium uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
                {s.l}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* รายการบทความ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', background: 'var(--border)' }}>
        {articles.map(a => {
          const isOpen = openId === a.id
          return (
            <div key={a.id} style={{ background: 'var(--bg)', padding: '16px 18px' }}>
              <div className="flex items-start justify-between gap-4 mb-1.5">
                <button onClick={() => setOpenId(isOpen ? null : a.id)} className="text-left flex-1">
                  <p className="text-[14px] font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.02em', lineHeight: 1.4 }}>
                    {a.title}
                  </p>
                </button>
                <span className="text-[10px] font-mono font-bold shrink-0 px-1.5 py-0.5"
                  style={{ color: 'var(--accent)', border: '1px solid var(--accent)' }}>
                  {a.law}
                </span>
              </div>

              <p className="text-[12px] mb-2.5" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>{a.summary}</p>

              {isOpen && (
                <div className="mb-3 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
                  <ArticleBody body={a.body} />
                </div>
              )}

              <div className="flex items-center justify-between flex-wrap gap-2">
                <button onClick={() => setOpenId(isOpen ? null : a.id)}
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--text-muted)', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
                  {isOpen ? 'ย่อบทความ' : 'อ่านบทความเต็ม'}
                </button>

                <div className="flex items-center gap-3">
                  {a.rating.count > 0 && (
                    <span className="text-[11px]" style={{ color: 'var(--text-faint)', fontVariantNumeric: 'tabular-nums' }}>
                      {a.rating.average} / 5 · {a.rating.count} เสียง
                    </span>
                  )}
                  {canRate ? (
                    <span className="flex items-center gap-2">
                      <Stars value={a.myRating ?? 0} onPick={n => onRate(a.id, n)} />
                      {a.myRating && (
                        <span className="text-[10px]" style={{ color: '#166534' }}>ให้แล้ว</span>
                      )}
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Stars value={Math.round(a.rating.average)} />
                      <span className="text-[10px]" style={{ color: 'var(--text-faint)' }}>ยืนยันตัวตนเพื่อให้คะแนน</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** เรนเดอร์ Markdown อย่างง่ายที่จำกัดไว้เฉพาะหัวข้อ รายการ และย่อหน้า */
function ArticleBody({ body }: { body: string }) {
  const lines = body.split('\n')
  return (
    <div>
      {lines.map((raw, i) => {
        const l = raw.trim()
        if (!l) return null
        if (l.startsWith('## ')) {
          return (
            <p key={i} className="text-[12.5px] font-bold mt-3 mb-1.5" style={{ color: 'var(--text)' }}>
              {l.slice(3)}
            </p>
          )
        }
        if (l.startsWith('- ') || l.startsWith('* ')) {
          return (
            <p key={i} className="text-[12px] mb-1 flex gap-2" style={{ color: 'var(--text-muted)', lineHeight: 1.65 }}>
              <span style={{ color: 'var(--text-faint)' }}>—</span>
              <span>{l.slice(2)}</span>
            </p>
          )
        }
        return (
          <p key={i} className="text-[12px] mb-2" style={{ color: 'var(--text-muted)', lineHeight: 1.75 }}>
            {l.replace(/^#+\s*/, '')}
          </p>
        )
      })}
    </div>
  )
}
