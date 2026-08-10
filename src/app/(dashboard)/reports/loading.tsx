export default function Loading() {
  return (
    <div className="p-6 space-y-4">
      <div className="h-7 w-32 rounded" style={{ background: 'var(--border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
      <div className="mt-6 grid grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-40 rounded" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)', opacity: 1 - i * 0.1 }} />
        ))}
      </div>
    </div>
  )
}
