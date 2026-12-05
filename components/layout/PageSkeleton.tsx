export default function PageSkeleton() {
  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:block w-64 bg-white border-r border-slate-200/80 p-5 space-y-4">
        <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
        <div className="space-y-2 pt-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-9 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      </div>
      <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <div className="pb-5 border-b border-slate-200/80 space-y-2">
          <div className="h-8 w-56 rounded-lg bg-slate-200/70 animate-pulse" />
          <div className="h-4 w-72 rounded-md bg-slate-200/50 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-slate-200/80 animate-pulse" />
      </div>
    </div>
  )
}
