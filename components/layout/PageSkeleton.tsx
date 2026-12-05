export default function PageSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50 flex">
      <div className="hidden lg:block w-64 bg-white border-r border-slate-200 p-6 space-y-4">
        <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
        <div className="space-y-2 pt-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-9 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      </div>
      <div className="flex-1 p-6 sm:p-8 space-y-6">
        <div className="h-8 w-56 rounded-lg bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    </div>
  )
}
