export default function CustomerDashboardLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <div className="h-20 border-b border-slate-100 bg-white" />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        <div className="h-36 rounded-3xl bg-[#0F2D4A]/15 animate-pulse" />
        <div className="flex gap-4 border-b border-gray-200 pb-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-5 w-28 rounded-lg bg-slate-200/70 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-80 rounded-2xl bg-slate-200/60 animate-pulse" />
          ))}
        </div>
      </main>
    </div>
  )
}
