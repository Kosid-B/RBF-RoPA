export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#07080f] text-white">
      <header className="border-b border-white/8 sticky top-0 z-10 bg-[#07080f]/90 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-lg flex items-center justify-center text-white text-sm font-bold">R</div>
            <div>
              <p className="text-sm font-bold text-white">R&B Food Supply</p>
              <p className="text-xs text-gray-500">ข้อมูลความโปร่งใสด้านคุ้มครองข้อมูลส่วนบุคคล</p>
            </div>
          </div>
          <span className="text-xs px-3 py-1 bg-white/5 text-gray-400 rounded-full border border-white/10 font-medium">
            🔒 อ่านอย่างเดียว
          </span>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-6">{children}</main>
      <footer className="border-t border-white/8 mt-12">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-gray-600">
          <span>บริษัท อาร์แอนด์บี ฟู้ด ซัพพลาย จำกัด · DPO: โฆษิต แก้วเต่า</span>
          <span>พ.ร.บ. PDPA 2562</span>
        </div>
      </footer>
    </div>
  )
}
