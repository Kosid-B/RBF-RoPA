# -*- coding: utf-8 -*-
"""
วิเคราะห์การกระจายตัวของฐานกฎหมาย (lawSection) ใน RoPA
เป้าหมาย: หาสัญญาณว่าฐานไหนถูกเลือกแบบ default มากกว่าพิจารณารายกิจกรรม
"""
import json, math
from collections import Counter, defaultdict

DATA = "src/data/ropa-data.json"
rows = json.load(open(DATA, encoding="utf-8"))
N = len(rows)

def norm(s):
    return (s or "").strip() or "(ไม่ระบุ)"

# ── 1. การกระจายภาพรวม ────────────────────────────────────────────
overall = Counter(norm(r.get("lawSection")) for r in rows)
print(f"=== 1. การกระจายฐานกฎหมายภาพรวม (N={N}) ===")
for b, c in overall.most_common():
    print(f"{b:14s} {c:4d}  {c/N*100:5.1f}%  {'█'*int(c/N*60)}")

# Herfindahl index (0=กระจาย, 1=กระจุกที่ฐานเดียว)
hhi = sum((c / N) ** 2 for c in overall.values())
# Shannon entropy / max entropy = evenness
k = len(overall)
ent = -sum((c/N) * math.log(c/N) for c in overall.values())
evenness = ent / math.log(k) if k > 1 else 0
print(f"\nจำนวนฐานที่ใช้จริง : {k}")
print(f"HHI (ความกระจุกตัว): {hhi:.3f}   [1/k = {1/k:.3f} คือกระจายเท่ากัน, 1.0 คือฐานเดียว]")
print(f"Evenness (0-1)     : {evenness:.3f}")

# ── 2. ฐานเด่นต่อแผนก + สัดส่วนที่ใช้ฐานเดียวล้วน ───────────────────
by_dept = defaultdict(list)
for r in rows:
    by_dept[norm(r.get("dept"))].append(norm(r.get("lawSection")))

print("\n=== 2. ความกระจุกตัวรายแผนก ===")
print(f"{'แผนก':<28}{'N':>4}{'ฐานที่ใช้':>10}{'ฐานเด่น':>12}{'สัดส่วน':>9}")
mono = []
for dept, bases in sorted(by_dept.items(), key=lambda x: -len(x[1])):
    c = Counter(bases)
    top, cnt = c.most_common(1)[0]
    share = cnt / len(bases)
    if share == 1.0 and len(bases) >= 5:
        mono.append((dept, len(bases), top))
    print(f"{dept:<28}{len(bases):>4}{len(c):>10}{top:>12}{share*100:>8.0f}%")

print("\n--- แผนกที่ใช้ฐานเดียวล้วน 100% และมี >= 5 กิจกรรม (สัญญาณ default ชัดที่สุด) ---")
for d, n, b in sorted(mono, key=lambda x: -x[1]):
    print(f"  {d:<28} {n:>3} กิจกรรม  →  {b} ทั้งหมด")
if not mono:
    print("  (ไม่พบ)")

# ── 3. Chi-squared: แผนก x ฐานกฎหมาย เป็นอิสระต่อกันหรือไม่ ────────
depts = sorted(by_dept)
bases_list = sorted(overall)
obs = {(d, b): 0 for d in depts for b in bases_list}
for r in rows:
    obs[(norm(r.get("dept")), norm(r.get("lawSection")))] += 1

chi2 = 0.0
low_exp = 0
cells = 0
contrib = []
for d in depts:
    rd = len(by_dept[d])
    for b in bases_list:
        exp = rd * overall[b] / N
        cells += 1
        if exp < 5:
            low_exp += 1
        if exp > 0:
            o = obs[(d, b)]
            term = (o - exp) ** 2 / exp
            chi2 += term
            contrib.append((term, d, b, o, exp))
dof = (len(depts) - 1) * (len(bases_list) - 1)
print(f"\n=== 3. Chi-squared (แผนก x ฐานกฎหมาย) ===")
print(f"chi2 = {chi2:.1f}, dof = {dof}")
print(f"เซลล์ที่ expected < 5: {low_exp}/{cells} ({low_exp/cells*100:.0f}%)"
      f"  → {'ค่า p ไม่น่าเชื่อถือ ใช้ดูทิศทางเท่านั้น' if low_exp/cells > 0.2 else 'ใช้ได้'}")
print("\nเซลล์ที่เบี่ยงจากค่าคาดหมายมากที่สุด 12 อันดับ:")
for term, d, b, o, e in sorted(contrib, reverse=True)[:12]:
    direction = "สูงเกินคาด" if o > e else "ต่ำกว่าคาด"
    print(f"  {d:<26}{b:<10} จริง {o:>3}  คาด {e:>5.1f}  {direction}  (contrib {term:.1f})")

# ── 4. สัญญาณ default: ฐานเดียวกันใช้กับ purpose ที่หลากหลายผิดปกติ ──
print("\n=== 4. ความหลากหลายของวัตถุประสงค์ต่อฐาน ===")
print("(ฐานที่ครอบ purpose หลากหลายมาก = ถูกใช้เป็นถังรวม)")
print(f"{'ฐาน':<12}{'กิจกรรม':>9}{'purpose ไม่ซ้ำ':>15}{'แผนก':>7}{'ratio':>8}")
pur = defaultdict(set)
dep = defaultdict(set)
for r in rows:
    b = norm(r.get("lawSection"))
    pur[b].add(norm(r.get("purpose"))[:60])
    dep[b].add(norm(r.get("dept")))
for b, c in overall.most_common():
    print(f"{b:<12}{c:>9}{len(pur[b]):>15}{len(dep[b]):>7}{len(pur[b])/c:>8.2f}")

# ── 5. ตรวจความสอดคล้อง purpose <-> ฐาน (keyword heuristic) ────────
HINT = {
    "สัญญา":        ["จ้าง", "สัญญา", "จัดซื้อ", "สั่งซื้อ", "ชำระ", "ส่งมอบ", "ขาย", "เช่า"],
    "หน้าที่ตามกม.": ["กฎหมาย", "ภาษี", "ประกันสังคม", "แรงงาน", "อย.", "รายงานหน่วยงาน", "กรม"],
    "ประโยชน์โดยชอบ": ["ตรวจสอบ", "ความปลอดภัย", "ป้องกัน", "cctv", "กล้อง", "รักษาความ", "บริหาร"],
}
print("\n=== 5. ความสอดคล้องระหว่างวัตถุประสงค์กับฐานที่เลือก ===")
sec_by_hint = defaultdict(Counter)
for r in rows:
    p = norm(r.get("purpose")).lower()
    b = norm(r.get("lawSection"))
    for hint, kws in HINT.items():
        if any(k.lower() in p for k in kws):
            sec_by_hint[hint][b] += 1
for hint, c in sec_by_hint.items():
    tot = sum(c.values())
    top = ", ".join(f"{k} {v} ({v/tot*100:.0f}%)" for k, v in c.most_common(4))
    print(f"  วัตถุประสงค์เข้าข่าย '{hint}' ({tot} กิจกรรม) → {top}")
