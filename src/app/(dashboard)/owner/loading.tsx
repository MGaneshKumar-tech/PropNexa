export default function OwnerDashboardLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <div className="h-20 border-b border-slate-100 bg-white" />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        <div className="h-36 rounded-3xl bg-[#0F2D4A]/15 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200/60 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-slate-200/50 animate-pulse" />
      </main>
    </div>
  )
}
