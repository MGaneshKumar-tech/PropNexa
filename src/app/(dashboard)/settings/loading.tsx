export default function SettingsLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <div className="h-20 border-b border-slate-100 bg-white" />
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        <div className="h-10 w-64 rounded-xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="h-60 rounded-2xl bg-slate-200/60 animate-pulse" />
          <div className="md:col-span-3 h-96 rounded-2xl bg-slate-200/50 animate-pulse" />
        </div>
      </main>
    </div>
  )
}
