export default function Loading() {
  return (
    <div className="p-6 space-y-4">
      <div className="h-7 w-48 rounded" style={{ background: 'var(--border)', animation: 'pulse 1.5s ease-in-out infinite' }} />
      <div className="h-4 w-72 rounded" style={{ background: 'var(--border)', animation: 'pulse 1.5s ease-in-out infinite', opacity: 0.6 }} />
      <div className="mt-6 space-y-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-12 rounded" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)', opacity: 1 - i * 0.08 }} />
        ))}
      </div>
    </div>
  )
}
