"""
RoPA Data Cleansing Script
แปลง Excel RoPA → ropa-data.json สำหรับ PDPA Manager
"""
import openpyxl, json, re
from collections import defaultdict

INPUT  = r'D:\RBF_PDPA\RoPA_PDPA 2025-ไฟล์รวมแก้ไขตาม DPO 1.xlsx'
OUTPUT = r'D:\RBF_PDPA\pdpa-pwa\src\data\ropa-data.json'

# ─── Normalize ม.24 → ม.24(x) code ──────────────────────────────────────────
LAW_MAP = {
    '* consent':        'ม.24(1)',
    'consent':          'ม.24(1)',
    '(2) vital':        'ม.24(4)',   # vital interest → ม.24(4) ป้องกันอันตราย
    '(3) contract':     'ม.24(3)',
    '(5) legitimate':   'ม.24(5)',
    '(6) legal oblig':  'ม.24(6)',
}

def map_law_section(raw: str | None) -> tuple[str, str]:
    """Return (lawSection, lawfulBasis) from raw Excel value."""
    if not raw:
        return ('ม.24(3)', 'สัญญา (Contract)')
    s = str(raw).strip().lower()
    for key, code in LAW_MAP.items():
        if s.startswith(key):
            display_map = {
                'ม.24(1)': 'ความยินยอม (Consent)',
                'ม.24(3)': 'สัญญา (Contract)',
                'ม.24(4)': 'ป้องกันอันตรายต่อชีวิต (Vital Interest)',
                'ม.24(5)': 'ประโยชน์โดยชอบด้วยกฎหมาย (Legitimate Interest)',
                'ม.24(6)': 'หน้าที่ตามกฎหมาย (Legal Obligation)',
            }
            return (code, display_map[code])
    # Fallback: document name in column → assume contract basis
    return ('ม.24(3)', 'สัญญา (Contract)')

def map_law26(raw: str | None) -> tuple[bool, str]:
    """Return (isSensitive, sensitiveType) from ม.26 column."""
    if not raw:
        return (False, '')
    s = str(raw).strip()
    if s.lower() in ('no', 'na', 'n/a', ''):
        return (False, '')
    if s.lower() == 'yes':
        return (True, 'ข้อมูลอ่อนไหว')
    # Specific sensitive type mentioned
    return (True, s)

def clean_str(v) -> str:
    if v is None:
        return ''
    s = str(v).strip()
    if s.upper() in ('N/A', 'NA', 'NONE', '-', ''):
        return ''
    return s

def dept_prefix(dept: str) -> str:
    """Generate 2-4 char prefix for ID generation."""
    mapping = {
        'hr': 'HR', 'it': 'IT',
        'qa': 'QA', 'r&d': 'RD', 'ra': 'RA',
        'regulatory': 'REG', 'credit control': 'CC',
        'micro lab': 'ML', 'organization development': 'OD',
        'ขนส่ง': 'TRP', 'ขาย modern trade': 'SMT', 'ขาย retail': 'SRT',
        'ขาย retail online': 'SRO', 'ขายต่างประเทศ': 'SEX',
        'ขายอุตสาหกรรม': 'SIN', 'คลังสินค้า': 'WH',
        'ควบคุมคุณภาพ': 'QC', 'ความปลอดภัย': 'SAF',
        'จัดซื้อ': 'PUR', 'ช่างซ่อมบำรุง': 'MNT',
        'บัญชี': 'ACC', 'ผลิต rb3': 'PRB', 'ผลิตขนมปัง': 'PBR',
        'วางแผนการผลิต': 'PLN', 'สิ่งแวดล้อม': 'ENV',
        'เลขานุการบริษัท': 'SEC', 'แรงงานสัมพันธ์': 'LR',
    }
    return mapping.get(dept.lower(), dept.upper()[:3].replace(' ', ''))

# ─── Load Excel ──────────────────────────────────────────────────────────────
print('Loading Excel...')
wb = openpyxl.load_workbook(INPUT, read_only=True, data_only=True)
ws = wb['RoPA']
all_rows = list(ws.iter_rows(min_row=2, max_row=2017, max_col=24, values_only=True))
data_rows = [r for r in all_rows if any(v for v in r[:6] if v)]
print(f'  Raw rows: {len(data_rows)}')

# ─── Group rows by (dept, activity/หน้าที่, docRef, purpose, dataSubject) ──
# Key = (dept, หน้าที่, docRef, purpose) — group dataTypes + dataSubject together
GroupKey = tuple  # (dept, activity, docRef, purpose)

groups: dict[GroupKey, dict] = {}
group_data_types: dict[GroupKey, list] = defaultdict(list)
group_subjects: dict[GroupKey, set] = defaultdict(set)

for r in data_rows:
    dept        = clean_str(r[0])
    activity    = clean_str(r[1])
    doc_ref     = clean_str(r[2])
    purpose     = clean_str(r[3])
    subject     = clean_str(r[5])
    data_type   = clean_str(r[6])
    access_right= clean_str(r[7])
    condition   = clean_str(r[8])
    recipients  = clean_str(r[9])
    retention   = clean_str(r[13])
    security    = clean_str(r[14])
    law24_raw   = clean_str(r[15])
    law_doc     = clean_str(r[16])
    law26_raw   = r[17]
    storage     = clean_str(r[23])

    if not dept or not activity:
        continue

    key = (dept, activity, doc_ref, purpose)

    if key not in groups:
        law_section, lawful_basis = map_law_section(law24_raw)
        sensitive, sensitive_type = map_law26(law26_raw)
        groups[key] = {
            'dept': dept,
            'activity': activity,
            'docRef': doc_ref,
            'purpose': purpose,
            'recipients': recipients,
            'retention': retention,
            'securityMeasures': security,
            'lawSection': law_section,
            'lawfulBasis': lawful_basis,
            'lawDoc': law_doc,
            'sensitive': sensitive,
            'sensitiveType': sensitive_type,
            'storageLocation': storage,
            'accessRight': access_right,
        }
    else:
        # Update sensitive flag if any row is positive
        s, st = map_law26(law26_raw)
        if s:
            groups[key]['sensitive'] = True
            if st and st != 'ข้อมูลอ่อนไหว':
                groups[key]['sensitiveType'] = st
        # Use the first non-empty values for other fields
        if not groups[key]['recipients'] and recipients:
            groups[key]['recipients'] = recipients
        if not groups[key]['retention'] and retention:
            groups[key]['retention'] = retention
        if not groups[key]['storageLocation'] and storage:
            groups[key]['storageLocation'] = storage

    if data_type:
        group_data_types[key].append(data_type)
    if subject:
        group_subjects[key].add(subject)

print(f'  Grouped into {len(groups)} unique activities')

# ─── Build output list with IDs ──────────────────────────────────────────────
# Sort by dept then activity for stable ordering
sorted_keys = sorted(groups.keys(), key=lambda k: (k[0], k[1]))

dept_counters: dict[str, int] = defaultdict(int)
output = []

for key in sorted_keys:
    g = groups[key]
    dept = g['dept']
    prefix = dept_prefix(dept)
    dept_counters[dept] += 1
    act_id = f'{prefix}-{dept_counters[dept]:03d}'

    # Deduplicate and join data types
    seen_dt = set()
    dt_list = []
    for dt in group_data_types[key]:
        if dt not in seen_dt:
            seen_dt.add(dt)
            dt_list.append(dt)
    data_types_str = ', '.join(dt_list)

    # Join subjects
    subjects_str = ', '.join(sorted(group_subjects[key]))

    record = {
        'id': act_id,
        'dept': dept,
        'activity': g['activity'],
        'docRef': g['docRef'],
        'purpose': g['purpose'],
        'dataSubject': subjects_str,
        'dataTypes': data_types_str,
        'recipients': g['recipients'],
        'retention': g['retention'],
        'securityMeasures': g['securityMeasures'],
        'lawfulBasis': g['lawfulBasis'],
        'lawSection': g['lawSection'],
        'lawDoc': g['lawDoc'],
        'sensitive': g['sensitive'],
        'storageLocation': g['storageLocation'],
    }
    if g['sensitive'] and g['sensitiveType']:
        record['sensitiveType'] = g['sensitiveType']

    output.append(record)

print(f'  Output records: {len(output)}')

# ─── Stats ───────────────────────────────────────────────────────────────────
sensitive_count = sum(1 for r in output if r['sensitive'])
law_dist = defaultdict(int)
for r in output:
    law_dist[r['lawSection']] += 1
print(f'  Sensitive activities: {sensitive_count}')
print('  Law section distribution:')
for k, v in sorted(law_dist.items()):
    print(f'    {k}: {v}')

# ─── Write JSON ──────────────────────────────────────────────────────────────
with open(OUTPUT, 'w', encoding='utf-8') as f:
    json.dump(output, f, ensure_ascii=False, indent=2)
print(f'\nWrote {len(output)} records to {OUTPUT}')
