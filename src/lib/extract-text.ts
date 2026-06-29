/**
 * Client-side text extraction from digital files
 * ไม่ส่งไฟล์ออกนอก — ทุกอย่างทำ on-device
 * รองรับ: PDF, DOCX, XLSX, XLS, CSV, TXT
 */

export interface ExtractResult {
  text: string
  fileType: string
  pages?: number
  sheets?: string[]
  rows?: number
  warning?: string
}

// ---- PDF ----
async function extractPdf(file: File): Promise<ExtractResult> {
  const pdfjsLib = await import('pdfjs-dist')
  // worker ต้องระบุ path จาก public folder
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const texts: string[] = []

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
    texts.push(pageText)
  }

  return { text: texts.join('\n\n'), fileType: 'PDF', pages: pdf.numPages }
}

// ---- DOCX ----
async function extractDocx(file: File): Promise<ExtractResult> {
  const mammoth = await import('mammoth')
  const arrayBuffer = await file.arrayBuffer()
  const result = await mammoth.extractRawText({ arrayBuffer })
  return {
    text: result.value,
    fileType: 'DOCX',
    warning: result.messages.length > 0 ? 'บางส่วนของเอกสารอาจไม่ถูกอ่าน' : undefined,
  }
}

// ---- XLSX / XLS / CSV ----
async function extractExcel(file: File): Promise<ExtractResult> {
  const XLSX = await import('xlsx')
  const arrayBuffer = await file.arrayBuffer()
  const workbook = XLSX.read(arrayBuffer, { type: 'array' })

  const allText: string[] = []
  let totalRows = 0

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName]
    const csvText = XLSX.utils.sheet_to_csv(sheet)
    if (csvText.trim()) {
      allText.push(`=== Sheet: ${sheetName} ===\n${csvText}`)
      const rows = csvText.split('\n').filter(r => r.trim()).length
      totalRows += rows
    }
  }

  return {
    text: allText.join('\n\n'),
    fileType: file.name.endsWith('.csv') ? 'CSV' : 'XLSX',
    sheets: workbook.SheetNames,
    rows: totalRows,
  }
}

// ---- TXT / CSV (plain) ----
async function extractText(file: File): Promise<ExtractResult> {
  const text = await file.text()
  return { text, fileType: file.name.endsWith('.csv') ? 'CSV' : 'TXT' }
}

// ---- Main dispatcher ----
export async function extractFileText(file: File): Promise<ExtractResult> {
  const name = file.name.toLowerCase()

  if (name.endsWith('.pdf')) return extractPdf(file)
  if (name.endsWith('.docx')) return extractDocx(file)
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) return extractExcel(file)
  if (name.endsWith('.csv')) return extractExcel(file)
  if (name.endsWith('.txt')) return extractText(file)

  // Fallback: try as text
  try { return extractText(file) } catch {
    throw new Error(`ไม่รองรับไฟล์ประเภท ${file.name.split('.').pop()?.toUpperCase()}`)
  }
}
