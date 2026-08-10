"""
RoPA Data Cleansing v2
======================
Group by (dept, activity, purpose, lawSection) → merge dataTypes into one comma list
Input : src/data/ropa-data.json  (588 rows, มีซ้ำ 99 กลุ่ม)
Output: src/data/ropa-data.json  (deduplicated, dataTypes merged)

Logic:
  KEY = (dept, activity, purpose, lawSection)
  - dataTypes      → union เอาไม่ซ้ำ, เรียงตามลำดับที่พบ
  - lawDoc         → ใช้ค่าแรก (ไม่ใช่ blank)
  - sensitive      → OR (ถ้า row ใดเป็น True ถือว่า sensitive)
  - sensitiveType  → union
  - recipients     → union
  - retention      → ใช้ค่าที่นานที่สุด (rough heuristic) หรือค่าแรก
  - securityMeasures → ใช้ค่าแรก (ไม่ใช่ blank)
  - storageLocation → union
  - id             → ใช้ id แรก ในกลุ่ม (เพื่อ stable reference)
  - docRef         → union รวม docRef ทั้งหมดในกลุ่ม
"""

import json, re
from pathlib import Path
from collections import OrderedDict

SRC = Path(__file__).parent.parent / "src" / "data" / "ropa-data.json"

def dedup_list(items):
    """Unique ordered list from comma-separated strings."""
    seen = OrderedDict()
    for item in items:
        for part in re.split(r',\s*', item):
            part = part.strip()
            if part and part not in seen:
                seen[part] = True
    return list(seen.keys())

def merge_group(rows):
    base = rows[0].copy()
    all_data_types    = [r.get("dataTypes", "") for r in rows if r.get("dataTypes")]
    all_sensitive_types= [r.get("sensitiveType", "") for r in rows if r.get("sensitiveType")]
    all_recipients    = [r.get("recipients", "") for r in rows if r.get("recipients")]
    all_storage       = [r.get("storageLocation", "") for r in rows if r.get("storageLocation")]
    all_doc_refs      = [r.get("docRef", "") for r in rows if r.get("docRef")]

    # Merge dataTypes
    base["dataTypes"]       = ", ".join(dedup_list(all_data_types))
    # Merge sensitiveType
    merged_st = dedup_list(all_sensitive_types)
    base["sensitiveType"]   = ", ".join(merged_st) if merged_st else ""
    # Merge recipients
    base["recipients"]      = ", ".join(dedup_list(all_recipients))
    # Merge storageLocation
    base["storageLocation"] = ", ".join(dedup_list(all_storage))
    # Merge docRef
    base["docRef"]          = ", ".join(dedup_list(all_doc_refs))
    # sensitive = OR
    base["sensitive"]       = any(r.get("sensitive", False) for r in rows)
    # lawDoc: first non-blank
    for r in rows:
        if r.get("lawDoc"):
            base["lawDoc"] = r["lawDoc"]
            break
    # securityMeasures: first non-blank
    for r in rows:
        if r.get("securityMeasures"):
            base["securityMeasures"] = r["securityMeasures"]
            break

    return base

def main():
    raw = json.loads(SRC.read_text(encoding="utf-8"))
    print(f"Input : {len(raw):,} rows")

    # Pass 1: group by (dept, activity, purpose, lawSection) — merge dataTypes
    groups = OrderedDict()
    for row in raw:
        key = (
            row.get("dept", ""),
            row.get("activity", ""),
            row.get("purpose", ""),
            row.get("lawSection", ""),
        )
        if key not in groups:
            groups[key] = []
        groups[key].append(row)

    # Count duplicates
    dup_groups = {k: v for k, v in groups.items() if len(v) > 1}
    print(f"Duplicate groups : {len(dup_groups):,}")
    print(f"Rows in dup groups: {sum(len(v) for v in dup_groups.values()):,}")

    # Merge
    merged = []
    for key, rows in groups.items():
        if len(rows) == 1:
            merged.append(rows[0])
        else:
            merged.append(merge_group(rows))

    print(f"Pass 1: {len(merged):,} rows  (ลด {len(raw)-len(merged):,} rows จากการ merge dataTypes)")

    # Show top merges pass 1
    for (dept, act, *_), rows in sorted(dup_groups.items(), key=lambda x: -len(x[1]))[:5]:
        print(f"  [{len(rows)}→1] {dept} — {act[:45]}")

    # Pass 2: group by (dept, activity, lawSection) — merge purpose (same legal basis)
    # PDPA: different lawSection = different legal basis = must stay separate
    groups2 = OrderedDict()
    for row in merged:
        key2 = (
            row.get("dept", ""),
            row.get("activity", ""),
            row.get("lawSection", ""),
        )
        if key2 not in groups2:
            groups2[key2] = []
        groups2[key2].append(row)

    dup_groups2 = {k: v for k, v in groups2.items() if len(v) > 1}
    print(f"\nPass 2 candidates (same dept+activity+lawSection, diff purpose): {len(dup_groups2)} groups")

    merged2 = []
    for key2, rows in groups2.items():
        if len(rows) == 1:
            merged2.append(rows[0])
        else:
            base = merge_group(rows)
            # Merge purposes into semicolon-separated list
            all_purposes = dedup_list([r.get("purpose", "") for r in rows if r.get("purpose")])
            base["purpose"] = "; ".join(all_purposes)
            merged2.append(base)

    print(f"Pass 2: {len(merged2):,} rows  (ลดเพิ่มอีก {len(merged)-len(merged2):,} rows)")
    for (dept, act, law), rows in sorted(dup_groups2.items(), key=lambda x: -len(x[1]))[:5]:
        print(f"  [{len(rows)}→1] {dept} — {act[:40]} [{law}]")

    merged = merged2

    # Validate
    keys_after = [(r["dept"], r["activity"], r["lawSection"]) for r in merged]
    assert len(keys_after) == len(set(keys_after)), "Still has duplicates after merge!"

    # Final stats
    sensitive_count = sum(1 for r in merged if r.get("sensitive"))
    dept_count = len({r["dept"] for r in merged})
    law_dist = {}
    for r in merged:
        sec = r.get("lawSection", "ไม่ระบุ")
        law_dist[sec] = law_dist.get(sec, 0) + 1
    print(f"\n=== สรุปผลลัพธ์สุดท้าย ===")
    print(f"กิจกรรมทั้งหมด : {len(merged):,} (จาก {len(raw):,} → ลด {len(raw)-len(merged):,})")
    print(f"แผนก/ฝ่าย     : {dept_count}")
    print(f"ข้อมูลอ่อนไหว  : {sensitive_count}")
    print(f"การกระจายฐานกฎหมาย:")
    for sec, cnt in sorted(law_dist.items(), key=lambda x: -x[1]):
        print(f"  {sec:12} : {cnt:3} กิจกรรม")

    # Write
    SRC.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n✓ Saved → {SRC}")

if __name__ == "__main__":
    main()
