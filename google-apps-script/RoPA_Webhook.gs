/**
 * Google Apps Script — RoPA Webhook Receiver
 * R&B Food Supply | PDPA Manager
 *
 * วิธีติดตั้ง:
 * 1. เปิด Google Sheets → Extensions → Apps Script
 * 2. วาง code นี้ใน Code.gs
 * 3. Deploy → New Deployment → Web App
 *    - Execute as: Me
 *    - Who has access: Anyone (หรือ Anyone within [organization])
 * 4. Copy Web App URL → ใส่ใน .env.local: GOOGLE_SHEETS_WEBHOOK_URL=<url>
 */

const SHEET_NAME = 'RoPA_Scanner_Log'

const HEADERS = [
  'Scan ID', 'วันที่/เวลา', 'ชื่อไฟล์', 'แผนก/ฝ่าย', 'ชื่อกิจกรรม',
  'เจ้าของข้อมูล (Data Subject)', 'ประเภทข้อมูล', 'ฐานกฎหมาย', 'มาตรา',
  'ข้อมูลอ่อนไหว ม.26', 'วัตถุประสงค์', 'ระยะเวลาเก็บ', 'มาตรการความปลอดภัย',
  'AI Confidence', 'DPO อนุมัติโดย', 'วันที่ DPO อนุมัติ'
]

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents)
    const ss = SpreadsheetApp.getActiveSpreadsheet()
    let sheet = ss.getSheetByName(SHEET_NAME)

    // สร้าง sheet ถ้ายังไม่มี
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME)
      sheet.appendRow(HEADERS)
      // จัดรูปแบบหัวตาราง
      const headerRange = sheet.getRange(1, 1, 1, HEADERS.length)
      headerRange.setBackground('#1e3a5f')
      headerRange.setFontColor('#ffffff')
      headerRange.setFontWeight('bold')
      sheet.setFrozenRows(1)
    }

    // เพิ่มแถวข้อมูล
    sheet.appendRow([
      data.scanId || '',
      data.timestamp ? new Date(data.timestamp).toLocaleString('th-TH') : new Date().toLocaleString('th-TH'),
      data.fileName || '',
      data.dept || '',
      data.activity || '',
      data.dataSubject || '',
      data.dataTypes || '',
      data.lawfulBasis || '',
      data.lawSection || '',
      data.isSensitive === 'ใช่' ? '⚠️ ใช่' : 'ไม่',
      data.purpose || '',
      data.retentionPeriod || '',
      data.securityMeasures || '',
      data.aiConfidence ? Math.round(data.aiConfidence * 100) + '%' : '',
      data.dpoApprovedBy || '',
      data.dpoApprovedAt ? new Date(data.dpoApprovedAt).toLocaleString('th-TH') : '',
    ])

    // ระบายสีแถวข้อมูลอ่อนไหว
    if (data.isSensitive === 'ใช่') {
      const lastRow = sheet.getLastRow()
      sheet.getRange(lastRow, 1, 1, HEADERS.length).setBackground('#fff5f5')
    }

    return ContentService
      .createTextOutput(JSON.stringify({ success: true, row: sheet.getLastRow() }))
      .setMimeType(ContentService.MimeType.JSON)

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ success: false, error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON)
  }
}

// GET endpoint สำหรับทดสอบว่า webhook ทำงาน
function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({
      status: 'ok',
      message: 'RoPA Webhook — R&B Food Supply PDPA Manager',
      sheet: SHEET_NAME
    }))
    .setMimeType(ContentService.MimeType.JSON)
}
