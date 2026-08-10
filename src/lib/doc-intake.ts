import 'server-only'
import type Anthropic from '@anthropic-ai/sdk'

/**
 * แปลงไฟล์ที่ผู้ใช้อัปโหลดเป็นบล็อกเนื้อหาสำหรับส่งให้โมเดลอ่าน
 * ใช้ร่วมกันระหว่างการประเมินกิจกรรม (assess) และการตรวจการปฏิบัติตามกฎหมาย (compliance)
 */

export const MAX_FILES = 8
export const MAX_BYTES = 12 * 1024 * 1024
export const ACCEPT_EXT = '.pdf,.docx,.txt,.md,.csv,.json,.xlsx,.png,.jpg,.jpeg,.webp'

export type Block = Anthropic.ContentBlockParam

export interface IntakeResult {
  blocks: Block[]
  skipped: string[]
  names: string[]
}

const IMG_MIME: Record<string, string> = {
  png: 'image/png', webp: 'image/webp', gif: 'image/gif',
  jpg: 'image/jpeg', jpeg: 'image/jpeg',
}

export async function readFiles(files: File[]): Promise<IntakeResult> {
  const blocks: Block[] = []
  const skipped: string[] = []
  const names: string[] = []

  for (const f of files) {
    if (f.size > MAX_BYTES) { skipped.push(`${f.name} — เกิน 12 MB`); continue }
    const buf = Buffer.from(await f.arrayBuffer())
    const name = f.name.toLowerCase()
    const ext = name.split('.').pop() ?? ''

    try {
      if (ext === 'pdf') {
        blocks.push({
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: buf.toString('base64') },
          title: f.name,
        } as Block)
      } else if (ext in IMG_MIME) {
        blocks.push({
          type: 'image',
          source: { type: 'base64', media_type: IMG_MIME[ext] as 'image/png', data: buf.toString('base64') },
        })
      } else if (ext === 'docx') {
        const mammoth = (await import('mammoth')).default
        const { value } = await mammoth.extractRawText({ buffer: buf })
        if (!value.trim()) { skipped.push(`${f.name} — ไม่พบข้อความ`); continue }
        blocks.push({ type: 'text', text: `[เอกสาร: ${f.name}]\n${value.slice(0, 120000)}` })
      } else if (ext === 'xlsx') {
        const XLSX = await import('xlsx')
        const wb = XLSX.read(buf, { type: 'buffer' })
        const parts = wb.SheetNames.slice(0, 10).map(s =>
          `[ชีต: ${s}]\n${XLSX.utils.sheet_to_csv(wb.Sheets[s]).slice(0, 40000)}`)
        const text = parts.join('\n\n')
        if (!text.trim()) { skipped.push(`${f.name} — ไฟล์ว่าง`); continue }
        blocks.push({ type: 'text', text: `[เอกสาร: ${f.name}]\n${text.slice(0, 120000)}` })
      } else if (['txt', 'md', 'csv', 'json'].includes(ext)) {
        const text = buf.toString('utf8')
        if (!text.trim()) { skipped.push(`${f.name} — ไฟล์ว่าง`); continue }
        blocks.push({ type: 'text', text: `[เอกสาร: ${f.name}]\n${text.slice(0, 120000)}` })
      } else {
        skipped.push(`${f.name} — ไม่รองรับนามสกุลนี้`)
        continue
      }
      names.push(f.name)
    } catch (e) {
      skipped.push(`${f.name} — อ่านไม่สำเร็จ (${(e as Error).message})`)
    }
  }

  return { blocks, skipped, names }
}
