export default function PropertyDetailLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <div className="h-20 border-b border-slate-100 bg-white" />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        <div className="h-12 w-72 rounded-xl bg-slate-200/70 animate-pulse" />
        <div className="h-80 w-full rounded-3xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 h-64 rounded-2xl bg-slate-200/60 animate-pulse" />
          <div className="lg:col-span-4 h-64 rounded-2xl bg-slate-200/60 animate-pulse" />
        </div>
      </main>
    </div>
  )
}
