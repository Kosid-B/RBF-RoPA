/**
 * Google Apps Script — Woodchip RoPA Backend
 * วิธีใช้:
 *  1. เปิด Google Sheets ใหม่ → Extensions → Apps Script
 *  2. วางโค้ดนี้ทั้งหมด → Save
 *  3. Run → setupSheet() ครั้งแรกเพื่อสร้าง headers และ import ข้อมูล
 *  4. Deploy → New deployment → Web app → Execute as Me → Anyone → Deploy
 *  5. Copy Web App URL ใส่ใน .env.local: GOOGLE_ROPA_URL=<url>
 */

const SHEET_NAME = 'RoPA_Woodchip';

const HEADERS = [
  'id', 'dept', 'activity', 'docRef', 'purpose',
  'dataSubject', 'dataTypes', 'recipients', 'retention',
  'securityMeasures', 'lawfulBasis', 'lawSection',
  'sensitive', 'sensitiveData', 'dataSource', 'storageLocation',
  'riskLevel', 'mitigation', 'status', 'dpoApprovedAt', 'updatedAt'
];

// ── Initial data imported from Excel ──────────────────────────────────────────
const INITIAL_DATA = [
  ["WC-001","Woodchip","การรับซื้อไม้","โปรแกรมตาชั่ง","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","ชื่อ-นามสกุล","ฝ่ายบัญชี","5 ปี","1. Hardisk คอมพิวเตอร์ตาชั่ง 2.Shared point ฝ่ายพลังงาน","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","Hardisk เครื่องชั่ง Share Point ฝ่ายพลังงาน","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-002","Woodchip","การรับซื้อไม้","โปรแกรมตาชั่ง","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","ที่อยู่","ฝ่ายบัญชี","5 ปี","1. Hardisk คอมพิวเตอร์ตาชั่ง 2.Shared point ฝ่ายพลังงาน","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","Hardisk เครื่องชั่ง Share Point ฝ่ายพลังงาน","ความเสี่ยงปานกลาง","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-003","Woodchip","การรับซื้อไม้","โปรแกรมตาชั่ง","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","ทะเบียนรถ","ฝ่ายบัญชี","5 ปี","1. Hardisk คอมพิวเตอร์ตาชั่ง 2.Shared point ฝ่ายพลังงาน","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","Hardisk เครื่องชั่ง Share Point ฝ่ายพลังงาน","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-004","Woodchip","การรับซื้อไม้","โปรแกรมตาชั่ง","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","เบอร์โทรศัพท์","ฝ่ายบัญชี","5 ปี","1. Hardisk คอมพิวเตอร์ตาชั่ง 2.Shared point ฝ่ายพลังงาน","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","Hardisk เครื่องชั่ง Share Point ฝ่ายพลังงาน","ความเสี่ยงปานกลาง","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-005","Woodchip","การรับซื้อไม้","ระบบบัญชีจ่ายเงินซื้อไม้","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","ชื่อ-นามสกุล","ฝ่ายบัญชี","5 ปี","ระบบบัญชี","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","ระบบบัญชี","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-006","Woodchip","การรับซื้อไม้","ระบบบัญชีจ่ายเงินซื้อไม้","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","เลขที่บัตรประชาชน","ฝ่ายบัญชี","5 ปี","ระบบบัญชี","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","ระบบบัญชี","ความเสี่ยงปานกลาง","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-007","Woodchip","การรับซื้อไม้","ระบบบัญชีจ่ายเงินซื้อไม้","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","เลขบัญชีธนาคาร","ฝ่ายบัญชี","5 ปี","ระบบบัญชี","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","ระบบบัญชี","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-008","Woodchip","การรับซื้อไม้","ระบบ GPS","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","ชื่อ-นามสกุล","ฝ่ายพลังงาน","5 ปี","ระบบ GPS","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","ระบบ GPS","ความเสี่ยงปานกลาง","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-009","Woodchip","การรับซื้อไม้","ระบบ GPS","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","ทะเบียนรถ","ฝ่ายพลังงาน","5 ปี","ระบบ GPS","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","ระบบ GPS","ความเสี่ยงปานกลาง","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-010","Woodchip","การรับซื้อไม้","ใบรับซื้อไม้","ใช้สำหรับการซื้อไม้ฟืน","ผู้ขาย","ลายเซ็นต์","ฝ่ายพลังงาน","5 ปี","แฟ้มเอกสาร","(5) Legitimate Interest (ประโยชน์โดยชอบด้วยกฎหมาย)","ม.24(5)",false,"","เจ้าของข้อมูล","แฟ้มเอกสาร","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-031","Woodchip","ขอใบอนุญาตประกอบกิจการโรงงาน (รง.4)","ใบอนุญาต รง.4","ใช้ในการขอใบอนุญาตโรงงาน","เจ้าหน้าที่ของหน่วยงานรัฐ","ชื่อ-นามสกุล","กรมโรงงานอุตสาหกรรม","ตลอดอายุใบอนุญาต","แฟ้มเอกสาร","(6) Legal Obligation (ปฏิบัติตามกฎหมาย)","ม.24(6)",false,"","หน่วยงานรัฐ","แฟ้มเอกสาร","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-032","Woodchip","ขอใบอนุญาตตั้งโรงงาน","ใบอนุญาตตั้งโรงงาน","ใช้ในการขอตั้งโรงงาน","เจ้าหน้าที่ของหน่วยงานรัฐ","ชื่อ-นามสกุล","กรมโรงงานอุตสาหกรรม","ตลอดอายุใบอนุญาต","แฟ้มเอกสาร","(6) Legal Obligation (ปฏิบัติตามกฎหมาย)","ม.24(6)",false,"","หน่วยงานรัฐ","แฟ้มเอกสาร","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-033","Woodchip","ขอใบอนุญาตตั้งโรงงาน","ใบอนุญาตตั้งโรงงาน","ใช้ในการขอตั้งโรงงาน","กรรมการบริษัท","ชื่อ-นามสกุล","กรมโรงงานอุตสาหกรรม","ตลอดอายุใบอนุญาต","แฟ้มเอกสาร","(6) Legal Obligation (ปฏิบัติตามกฎหมาย)","ม.24(6)",false,"","บริษัท","แฟ้มเอกสาร","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-034","Woodchip","แจ้งรายได้ประจำเดือน","สลิปเงินเดือน","ใช้สำหรับแจ้งรายได้พนักงาน","พนักงานบริษัท","ชื่อ-นามสกุล","ฝ่ายบัญชี","5 ปี","ระบบบัญชีเงินเดือน","(3) Contract (สัญญา)","ม.24(3)",false,"","พนักงาน","ระบบบัญชีเงินเดือน","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-035","Woodchip","แจ้งรายได้ประจำเดือน","สลิปเงินเดือน","ใช้สำหรับแจ้งรายได้พนักงาน","พนักงานบริษัท","ลายเซ็นต์","ฝ่ายบัญชี","5 ปี","ระบบบัญชีเงินเดือน","(3) Contract (สัญญา)","ม.24(3)",false,"","พนักงาน","ระบบบัญชีเงินเดือน","ความเสี่ยงปานกลาง","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""],
  ["WC-036","Woodchip","แจ้งรายได้ประจำเดือน","สลิปเงินเดือน","ใช้สำหรับแจ้งรายได้พนักงาน","บุคคลทั่วไป","ชื่อ-นามสกุล","ฝ่ายบัญชี","5 ปี","ระบบบัญชีเงินเดือน","(3) Contract (สัญญา)","ม.24(3)",false,"","พนักงาน","ระบบบัญชีเงินเดือน","ความเสี่ยงน้อย","1) กำหนดมาตรการจัดการความเสี่ยง","approved","",""]
];

// ── Setup: สร้าง Sheet + Headers + ข้อมูลเริ่มต้น ─────────────────────────────
function setupSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  sheet.clearContents();

  // Header row (style)
  const headerRow = sheet.getRange(1, 1, 1, HEADERS.length);
  headerRow.setValues([HEADERS]);
  headerRow.setBackground('#0d0f1a');
  headerRow.setFontColor('#22d3ee');
  headerRow.setFontWeight('bold');
  sheet.setFrozenRows(1);

  // Import initial data
  if (INITIAL_DATA.length > 0) {
    sheet.getRange(2, 1, INITIAL_DATA.length, HEADERS.length).setValues(INITIAL_DATA);
  }

  // Auto-resize columns
  sheet.autoResizeColumns(1, HEADERS.length);

  SpreadsheetApp.flush();
  Logger.log('Sheet setup complete: ' + INITIAL_DATA.length + ' rows imported');
}

// ── doGet: อ่านข้อมูล ─────────────────────────────────────────────────────────
function doGet(e) {
  const secret = e?.parameter?.secret;
  if (secret !== PropertiesService.getScriptProperties().getProperty('API_SECRET')) {
    return jsonOut({ error: 'unauthorized' }, 401);
  }

  const action = e?.parameter?.action ?? 'list';
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) return jsonOut({ error: 'Sheet not found' }, 404);

  if (action === 'list') {
    const rows = getRows(sheet);
    const depts = {};
    rows.forEach(r => {
      if (!depts[r.dept]) depts[r.dept] = [];
      depts[r.dept].push(r);
    });
    return jsonOut({
      total: rows.length,
      departments: Object.entries(depts).map(([dept, acts]) => ({
        dept, count: acts.length, activities: acts
      }))
    });
  }

  if (action === 'get' && e?.parameter?.id) {
    const rows = getRows(sheet);
    const row = rows.find(r => r.id === e.parameter.id);
    return row ? jsonOut(row) : jsonOut({ error: 'not found' }, 404);
  }

  return jsonOut({ error: 'unknown action' }, 400);
}

// ── doPost: เพิ่ม / แก้ไข / อนุมัติ ──────────────────────────────────────────
function doPost(e) {
  const body = JSON.parse(e?.postData?.contents ?? '{}');
  const secret = body?.secret;
  if (secret !== PropertiesService.getScriptProperties().getProperty('API_SECRET')) {
    return jsonOut({ error: 'unauthorized' }, 401);
  }

  const action = body?.action;
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) return jsonOut({ error: 'Sheet not found' }, 404);

  // เพิ่มแถวใหม่
  if (action === 'add') {
    const d = body.data;
    const now = new Date().toISOString();
    const lastRow = sheet.getLastRow();
    const newId = 'WC-' + String(lastRow).padStart(3, '0');
    const row = [
      newId, d.dept??'Woodchip', d.activity??'', d.docRef??'', d.purpose??'',
      d.dataSubject??'', d.dataTypes??'', d.recipients??'', d.retention??'',
      d.securityMeasures??'', d.lawfulBasis??'', d.lawSection??'ม.24(5)',
      d.sensitive??false, d.sensitiveData??'', d.dataSource??'', d.storageLocation??'',
      d.riskLevel??'', d.mitigation??'', 'pending', '', now
    ];
    sheet.appendRow(row);
    return jsonOut({ success: true, id: newId });
  }

  // อนุมัติ DPO
  if (action === 'approve') {
    const id = body.id;
    const rows = sheet.getDataRange().getValues();
    const idCol = HEADERS.indexOf('id');
    const statusCol = HEADERS.indexOf('status');
    const approvedCol = HEADERS.indexOf('dpoApprovedAt');
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][idCol] === id) {
        sheet.getRange(i + 1, statusCol + 1).setValue('approved');
        sheet.getRange(i + 1, approvedCol + 1).setValue(new Date().toISOString());
        return jsonOut({ success: true, id });
      }
    }
    return jsonOut({ error: 'not found' }, 404);
  }

  return jsonOut({ error: 'unknown action' }, 400);
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function getRows(sheet) {
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0];
  return data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i]; });
    return obj;
  });
}

function jsonOut(data, code) {
  const output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

// ── ตั้งค่า API_SECRET ────────────────────────────────────────────────────────
function setApiSecret() {
  // เรียกครั้งเดียว — ใส่ค่า secret ที่ต้องการ แล้ว Run function นี้
  PropertiesService.getScriptProperties().setProperty('API_SECRET', 'CHANGE_THIS_SECRET_KEY');
  Logger.log('API_SECRET set');
}
