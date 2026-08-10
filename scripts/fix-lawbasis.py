# -*- coding: utf-8 -*-
"""
แก้ไขฐานกฎหมายใน RoPA ตามข้อค้นพบ 1-4
กติกา: rule-based ตรวจสอบย้อนกลับได้ทุกรายการ + เก็บรายงาน before/after ให้ DPO อนุมัติ

มาตรา 24 พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล 2562
  (1) จดหมายเหตุ / วิจัย / สถิติ
  (2) ป้องกันหรือระงับอันตรายต่อชีวิต ร่างกาย สุขภาพ
  (3) ปฏิบัติตามสัญญา / ดำเนินการตามคำขอก่อนเข้าทำสัญญา
  (4) ภารกิจเพื่อประโยชน์สาธารณะ / ใช้อำนาจรัฐ   <-- เอกชนใช้ไม่ได้
  (5) ประโยชน์โดยชอบด้วยกฎหมาย
  (6) ปฏิบัติตามกฎหมาย
ความยินยอมอยู่ที่ ม.19 ไม่ใช่ ม.24
"""
import json, csv, shutil, os

SRC = "src/data/ropa-data.json"
BAK = "src/data/ropa-data.backup-prefix.json"
REPORT = "scripts/lawbasis-changes.csv"

LABEL = {
    "ม.24(2)": "ป้องกันอันตรายต่อชีวิต (Vital Interest)",
    "ม.24(3)": "สัญญา (Contract)",
    "ม.24(5)": "ประโยชน์โดยชอบด้วยกฎหมาย (Legitimate Interest)",
    "ม.24(6)": "หน้าที่ตามกฎหมาย (Legal Obligation)",
}

def has(text, words):
    return any(w in text for w in words)

# ── R1: ป้องกันอันตรายต่อชีวิต ม.24(2) ──────────────────────────────
# ต้องเป็นการ "ใช้จริงตอนเกิดเหตุ" ไม่ใช่การฝึกซ้อม/อบรม ซึ่งเป็นหน้าที่ตามกฎหมาย
VITAL = ["ฉุกเฉิน", "ปฐมพยาบาล", "ช่วยชีวิต", "กู้ภัย"]
VITAL_EXCLUDE = ["ซ้อม", "ฝึก", "อบรม", "แผนฉุกเฉิน", "เปรียบเทียบราคา", "ใบเสนอราคา"]

# ── R2: สัญญาแกนหลัก ม.24(3) — มาก่อนฐานกฎหมาย ────────────────────
# การจ้างงาน/จ่ายค่าจ้าง แม้จะมีการนำส่งภาษี-ประกันสังคมพ่วง
# แต่ฐานหลักคือสัญญาจ้างซึ่งเจ้าของข้อมูลเป็นคู่สัญญา
CONTRACT_CORE = [
    "จ้างงาน", "สัญญาจ้าง", "ค่าตอบแทน", "เงินเดือน", "ค่าจ้าง", "โบนัส",
    "สวัสดิการ", "บรรจุ", "ลาออก", "พ้นสภาพ",
    "สมัครงาน", "สัมภาษณ์งาน", "สรรหา", "คัดเลือกพนักงาน",
    "สัญญาเช่า", "ทำสัญญา", "ต่ออายุสัญญา", "ต่ออายุการใช้",
]

# ── R3: ปฏิบัติตามกฎหมาย ม.24(6) ────────────────────────────────────
LEGAL = [
    "ใบอนุญาต", "ต่ออายุใบอนุญาต", "หน่วยงานราชการ", "ราชการ", "กรมพัฒนาฝีมือแรงงาน",
    "กรมสวัสดิการ", "กรมโรงงาน", "กรมควบคุมมลพิษ", "สรรพากร", "ภาษี",
    "ประกันสังคม", "อย.", "ตลาดหลักทรัพย์", "ก.ล.ต.", "กลต",
    "ตามกฎหมายกำหนด", "ตามที่กฎหมาย", "ตามกฏหมาย", "ตามกฎหมาย",
    "กฎกระทรวง", "ข้อบังคับ", "พรบ.", "พ.ร.บ.", "นำส่งหน่วยงาน", "แจ้งหน่วยงาน",
]
LAWDOC_HINT = ["พรบ", "พ.ร.บ", "กฎกระทรวง", "ประกาศกระทรวง", "ประกาศคณะกรรมการ", "ระเบียบ"]

# ── R4: สัญญาเชิงธุรกรรม ม.24(3) ────────────────────────────────────
CONTRACT_ACT = [
    "ขาย", "สั่งซื้อ", "จัดซื้อ", "ใบเสนอราคา", "เสนอราคา", "สัญญา", "ชำระ",
    "ส่งมอบ", "จ้าง", "เช่า", "ใบสั่ง", "วางบิล", "เก็บเงิน", "ลูกหนี้",
    "เจ้าหนี้", "ส่งสินค้า", "รับสินค้า", "คำสั่งซื้อ", "order", "invoice",
    "สมัครงาน", "สัมภาษณ์งาน", "คัดเลือก", "สรรหา", "บรรจุ",
    "เงินเดือน", "ค่าจ้าง", "สวัสดิการ", "โบนัส", "ลาออก",
]
EXTERNAL_SUBJ = ["ลูกค้า", "คู่ค้า", "ผู้สมัครงาน", "supplier", "vendor"]

# ── R5: ประโยชน์โดยชอบ ม.24(5) — งานกำกับ/ควบคุมภายใน ────────────────
LEGITIMATE = [
    "ตรวจสอบ", "สอบทาน", "สอบสวน", "กำกับ", "cctv", "กล้องวงจรปิด",
    "รักษาความปลอดภัย", "ความปลอดภัย", "บำรุงรักษา", "ซ่อมบำรุง",
    "ประเมิน", "ร้องเรียน", "บริหารจัดการ", "ควบคุมภายใน", "ความเสี่ยง",
    "ทะเบียน", "ธรรมาภิบาล", "ความยั่งยืน", "esg", "csr", "อบรม", "ฝึกอบรม",
    "เยี่ยมชม", "ผู้มาติดต่อ", "วินัย", "สถิติ", "รายงาน",
]


def classify(r):
    """คืน (section, rule) — None ถ้าไม่มีกติกาไหนเข้า ให้คงของเดิม"""
    act = (r.get("activity") or "").lower()
    pur = (r.get("purpose") or "").lower()
    doc = (r.get("lawDoc") or "").lower()
    rcp = (r.get("recipients") or "").lower()
    subj = (r.get("dataSubject") or "").lower()
    blob = f"{act} {pur}"

    # R1 — ใช้ข้อมูลตอนเกิดเหตุจริง (ไม่นับการฝึกซ้อม ซึ่งเป็นหน้าที่ตามกฎหมาย)
    if has(blob, VITAL) and not has(blob, VITAL_EXCLUDE):
        return "ม.24(2)", "R1 ป้องกันอันตรายต่อชีวิต"

    # R2 — สัญญาแกนหลัก มาก่อนฐานกฎหมาย
    if has(blob, CONTRACT_CORE):
        return "ม.24(3)", "R2 สัญญาแกนหลัก (จ้างงาน/ก่อนทำสัญญา)"

    # R3 — อ้างตัวบทกฎหมาย หรือนำส่งหน่วยงานรัฐ
    if has(doc, LAWDOC_HINT) or has(blob, LEGAL) or has(rcp, ["กรม", "กระทรวง", "สำนักงาน", "ราชการ"]):
        return "ม.24(6)", "R3 ปฏิบัติตามกฎหมาย"

    # R4 — ธุรกรรมกับคู่สัญญาภายนอก
    if has(blob, CONTRACT_ACT) and has(subj, EXTERNAL_SUBJ):
        return "ม.24(3)", "R4 ธุรกรรมตามสัญญากับคู่สัญญาภายนอก"

    # R5 — งานกำกับ ควบคุม ตรวจสอบภายใน
    if has(blob, LEGITIMATE):
        return "ม.24(5)", "R5 ประโยชน์โดยชอบด้วยกฎหมาย"

    # R6 — เจ้าของข้อมูลเป็นบุคลากรภายในล้วน และไม่มีลักษณะธุรกรรม
    #      = งานบริหารจัดการภายใน ไม่ใช่การปฏิบัติตามสัญญากับเจ้าของข้อมูล
    if subj and not has(subj, EXTERNAL_SUBJ) and not has(blob, CONTRACT_ACT):
        return "ม.24(5)", "R6 งานภายในองค์กร (ไม่มีคู่สัญญาเป็นเจ้าของข้อมูล)"

    return None, ""


def main():
    rows = json.load(open(SRC, encoding="utf-8"))
    if not os.path.exists(BAK):
        shutil.copy(SRC, BAK)

    changes = []
    for r in rows:
        old_sec = (r.get("lawSection") or "").strip()
        old_lbl = r.get("lawfulBasis") or ""
        new_sec, rule = classify(r)

        # ฐานที่ต้องแก้แน่นอน: (4) เอกชนใช้ไม่ได้, (1) ไม่มีรายการใดเป็นวิจัย/จดหมายเหตุ
        must_fix = old_sec in ("ม.24(4)", "ม.24(1)")

        if new_sec is None:
            if must_fix:
                new_sec, rule = "ม.24(5)", "R5 fallback ประโยชน์โดยชอบ"
            else:
                continue

        if new_sec == old_sec:
            continue

        r["lawSection"] = new_sec
        r["lawfulBasis"] = LABEL[new_sec]
        changes.append({
            "id": r["id"], "dept": r["dept"], "activity": r["activity"][:60],
            "purpose": (r.get("purpose") or "")[:80],
            "from": old_sec, "from_label": old_lbl,
            "to": new_sec, "to_label": LABEL[new_sec],
            "rule": rule,
            "must_fix": "YES" if must_fix else "",
        })

    json.dump(rows, open(SRC, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    with open(REPORT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(changes[0].keys()))
        w.writeheader()
        w.writerows(changes)

    # ── สรุป ──
    from collections import Counter
    print(f"แก้ไข {len(changes)} / {len(rows)} กิจกรรม  ({len(changes)/len(rows)*100:.1f}%)")
    print(f"สำรองต้นฉบับ: {BAK}")
    print(f"รายงานรายการ: {REPORT}\n")

    print("=== การย้ายฐาน ===")
    for (a, b), c in Counter((x["from"], x["to"]) for x in changes).most_common():
        print(f"  {a} -> {b}   {c:>4} รายการ")

    print("\n=== เกิดจากกติกาข้อใด ===")
    for k, c in Counter(x["rule"] for x in changes).most_common():
        print(f"  {c:>4}  {k}")

    print("\n=== การกระจายฐานหลังแก้ ===")
    after = Counter((r.get("lawSection") or "").strip() for r in rows)
    N = len(rows)
    hhi = sum((c / N) ** 2 for c in after.values())
    for s, c in sorted(after.items()):
        print(f"  {s:10s} {c:>4}  {c/N*100:>5.1f}%")
    print(f"  HHI = {hhi:.3f}")

    print("\n=== แผนกที่ยังใช้ฐานเดียวล้วน (>=5 กิจกรรม) ===")
    from collections import defaultdict
    bd = defaultdict(list)
    for r in rows:
        bd[r["dept"]].append(r["lawSection"])
    mono = [(d, len(v)) for d, v in bd.items() if len(set(v)) == 1 and len(v) >= 5]
    if mono:
        for d, n in sorted(mono, key=lambda x: -x[1]):
            print(f"  {d} ({n})")
    else:
        print("  ไม่เหลือแล้ว")


if __name__ == "__main__":
    main()
