import { PropertyCardSkeleton } from '@/components/ui/Skeleton'

export default function ExploreLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <div className="h-20 border-b border-slate-100 bg-white" />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        <div className="h-28 rounded-3xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <PropertyCardSkeleton />
          <PropertyCardSkeleton />
          <PropertyCardSkeleton />
        </div>
      </main>
    </div>
  )
}
