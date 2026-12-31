'use client'

import React from 'react'
import Link from 'next/link'
import { Scale, ArrowLeft } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { PropertyComparisonTable } from '@/components/ui/CompareModal'
import { useCompare } from '@/components/providers/CompareProvider'

export default function ComparePage() {
  const compare = useCompare()
  const items = compare?.compareItems || []

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-5">
          <div>
            <Link
              href="/explore"
              className="text-xs font-semibold text-gray-500 hover:text-[#10B981] inline-flex items-center gap-1 mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Explore Properties
            </Link>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="mint" className="gap-1">
                <Scale className="w-3.5 h-3.5 text-[#10B981]" /> Side-by-Side Comparison
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F2D4A]">
              Smart Property Comparison ({items.length} of 4)
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Compare price, area, bedrooms, category, location, and amenities side-by-side with automatic difference highlighting.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-200 p-4 sm:p-6 shadow-xs">
          <PropertyComparisonTable
            properties={items}
            onRemove={compare?.removeFromCompare}
            onClearAll={compare?.clearCompare}
            preferences={compare?.activePreferences}
          />
        </div>
      </main>
      <Footer />
    </div>
  )
}
