export default function Loading() {
  return (
    <div className="p-6 space-y-4">
      <div className="h-7 w-52 rounded" style={{ background: 'var(--border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
      <div className="h-4 w-80 rounded" style={{ background: 'var(--border)', animation: 'pulse 1.5s ease-in-out infinite', opacity: 0.6 }} />
      <div className="mt-6 space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-16 rounded" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)', opacity: 1 - i * 0.1 }} />
        ))}
      </div>
    </div>
  )
}
