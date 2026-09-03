import type { Metadata } from 'next'
import {
  MATRIX, CAPABILITIES, CAPABILITY_LABEL, ROLE_LABEL, AUTH_METHOD,
  EMPLOYEE_CODE_SAFEGUARDS, type Principal, type Capability,
} from '@/lib/rbac'

export const metadata: Metadata = { title: 'สิทธิ์การเข้าถึง | PDPA Manager' }

const ORDER: Principal[] = ['admin', 'dpo', 'dept_head', 'viewer', 'employee_code', 'employee_code_dept']

/**
 * เอกสารแสดงสิทธิ์การเข้าถึง สร้างจากแบบจำลอง RBAC ในโค้ดโดยตรง
 * จึงตรงกับสิ่งที่ระบบบังคับใช้จริงเสมอ ไม่ใช่ตารางที่พิมพ์ไว้แล้วล้าสมัย
 * ใช้เป็นหลักฐานประกอบข้อ 4(6)(ก) และ (ข) ของประกาศ คคส. พ.ศ. 2565
 */
export default function AccessControlPage() {
  return (
    <div className="p-6 max-w-5xl">
      <p className="text-[10px] font-bold tracking-[0.14em] uppercase mb-2" style={{ color: 'var(--text-faint)' }}>
        ข้อ 4(6)(ก) และ (ข) · ISO/IEC 27001 มาตรการ 5.15 และ 5.18
      </p>
      <h1 className="text-xl font-bold" style={{ color: 'var(--text)', letterSpacing: '-0.03em' }}>
        สิทธิ์การเข้าถึงระบบ
      </h1>
      <p className="text-sm mt-1 mb-5" style={{ color: 'var(--text-muted)', lineHeight: 1.7 }}>
        ตารางนี้สร้างจากกติกาที่ระบบบังคับใช้จริงในโค้ด จึงตรงกับพฤติกรรมของระบบเสมอ
        ใช้ประกอบการทบทวนสิทธิ์ตามรอบ และเป็นหลักฐานว่าองค์กรให้สิทธิ์เท่าที่จำเป็น
        ช่องทางรหัสพนักงานแยกเป็นสองระดับ ผู้ที่ยังไม่ระบุหน่วยงานดูทะเบียนได้อย่างเดียว
        เมื่อระบุหน่วยงานแล้วจึงได้สิทธิ์แก้ไขทะเบียนของหน่วยงานตนเอง
      </p>

      <div className="mb-6" style={{ border: '1px solid var(--border)' }}>
        <p className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider"
          style={{ color: 'var(--text-muted)', background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border)' }}>
          ช่องทางการยืนยันตัวตน
        </p>
        {ORDER.map(p => (
          <div key={p} className="px-4 py-2.5 grid grid-cols-3 gap-4 text-[12px]"
            style={{ borderBottom: '1px solid var(--border)' }}>
            <span className="font-semibold" style={{ color: 'var(--text)' }}>
              {ROLE_LABEL[p]}
              <span className="block text-[9.5px] font-mono font-normal mt-0.5" style={{ color: 'var(--text-faint)' }}>{p}</span>
            </span>
            <span className="col-span-2" style={{ color: 'var(--text-muted)', lineHeight: 1.65 }}>
              {AUTH_METHOD[p]}
            </span>
          </div>
        ))}
      </div>

      <div style={{ border: '1px solid var(--border)', overflowX: 'auto' }}>
        <table className="w-full text-[11.5px]" style={{ borderCollapse: 'collapse', minWidth: '880px' }}>
          <thead>
            <tr>
              <th className="text-left px-3 py-2.5 text-[9px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-faint)', borderBottom: '1px solid var(--border-mid)', background: 'var(--bg-subtle)' }}>
                ความสามารถ
              </th>
              {ORDER.map(p => (
                <th key={p} className="px-2 py-2.5 text-[9px] font-bold uppercase tracking-wider text-center"
                  style={{ color: 'var(--text-faint)', borderBottom: '1px solid var(--border-mid)', background: 'var(--bg-subtle)', width: '92px', lineHeight: 1.35 }}>
                  {p === 'employee_code' ? 'รหัสพนักงาน ยังไม่ระบุหน่วยงาน'
                    : p === 'employee_code_dept' ? 'รหัสพนักงาน ระบุหน่วยงานแล้ว'
                    : ROLE_LABEL[p]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CAPABILITIES.map((c: Capability) => (
              <tr key={c}>
                <td className="px-3 py-2" style={{ borderBottom: '1px solid var(--border)', color: 'var(--text)' }}>
                  {CAPABILITY_LABEL[c]}
                  <span className="block text-[9px] font-mono mt-0.5" style={{ color: 'var(--text-faint)' }}>{c}</span>
                </td>
                {ORDER.map(p => {
                  const ok = MATRIX[p].includes(c)
                  return (
                    <td key={p} className="px-2 py-2 text-center"
                      style={{ borderBottom: '1px solid var(--border)' }}>
                      <span style={{
                        color: ok ? '#166534' : 'var(--border-mid)',
                        fontWeight: ok ? 700 : 400, fontSize: ok ? '13px' : '12px',
                      }}>
                        {ok ? '●' : '—'}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6" style={{ border: '1px solid var(--border)' }}>
        <p className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider"
          style={{ color: 'var(--text-muted)', background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border)' }}>
          มาตรการชดเชยของช่องทางรหัสพนักงาน
        </p>
        <div className="px-4 py-3.5">
          <p className="text-[12px] mb-2.5" style={{ color: 'var(--text-muted)', lineHeight: 1.75 }}>
            ช่องทางนี้ยืนยันตัวตนด้วยตัวระบุเพียงอย่างเดียว ไม่มีรหัสผ่าน และรหัสพนักงานมิใช่ความลับ
            จึงมีความน่าเชื่อถือต่ำกว่าบัญชีระบบ ระบบจึงกำหนดมาตรการชดเชยไว้ดังนี้
          </p>
          <ul className="text-[12px]" style={{ color: 'var(--text)', lineHeight: 1.85 }}>
            {EMPLOYEE_CODE_SAFEGUARDS.map((x, i) => <li key={i}>· {x}</li>)}
          </ul>
        </div>
      </div>

      <div className="sw-alert sw-alert-info text-[11px] mt-5">
        ทบทวนสิทธิ์ผู้ใช้ทุก 6 เดือน และถอนสิทธิ์ทันทีเมื่อพนักงานพ้นสภาพ ตามข้อ 4(6)(ข) ·
        สิทธิ์ของช่องทางรหัสพนักงานผูกกับทะเบียนพนักงาน การถอนสิทธิ์ทำโดยนำรหัสออกจากทะเบียน ·
        หากเปลี่ยนแปลงกติกาในโค้ด ตารางนี้จะเปลี่ยนตามโดยอัตโนมัติ
      </div>
    </div>
  )
}
