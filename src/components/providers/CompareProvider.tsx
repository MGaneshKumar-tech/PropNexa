'use client'

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Layers, X, ArrowRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { CompareModal, type PropertyCompareItem } from '@/components/ui/CompareModal'
import { Button, buttonVariants } from '@/components/ui/Button'
import type { MatchSearchPreferences } from '@/lib/algorithms/explainableMatch'

const STORAGE_KEY = 'propnexa_compare_items'
const MAX_COMPARE_ITEMS = 4

interface CompareContextValue {
  compareItems: PropertyCompareItem[]
  isCompared: (id: string) => boolean
  toggleCompare: (item: PropertyCompareItem) => void
  removeFromCompare: (id: string) => void
  clearCompare: () => void
  compareNotice: string | null
  clearNotice: () => void
  isModalOpen: boolean
  openCompareModal: () => void
  closeCompareModal: () => void
  activePreferences: MatchSearchPreferences | null
  setActivePreferences: (prefs: MatchSearchPreferences | null) => void
}

const CompareContext = createContext<CompareContextValue | null>(null)

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [compareItems, setCompareItems] = useState<PropertyCompareItem[]>([])
  const [compareNotice, setCompareNotice] = useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [activePreferences, setActivePreferencesState] = useState<MatchSearchPreferences | null>(null)
  const pathname = usePathname()

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) setCompareItems(parsed.slice(0, MAX_COMPARE_ITEMS))
      }
      const savedPrefs = sessionStorage.getItem('propnexa_active_search_prefs')
      if (savedPrefs) {
        const parsedPrefs = JSON.parse(savedPrefs)
        if (parsedPrefs && typeof parsedPrefs === 'object') setActivePreferencesState(parsedPrefs)
      }
    } catch {
      // Ignore storage errors
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compareItems))
    } catch {
      // Ignore storage errors
    }
  }, [compareItems])

  useEffect(() => {
    if (!compareNotice) return
    const timer = setTimeout(() => setCompareNotice(null), 4500)
    return () => clearTimeout(timer)
  }, [compareNotice])

  const setActivePreferences = useCallback((prefs: MatchSearchPreferences | null) => {
    setActivePreferencesState(prefs)
    try {
      if (prefs) sessionStorage.setItem('propnexa_active_search_prefs', JSON.stringify(prefs))
      else sessionStorage.removeItem('propnexa_active_search_prefs')
    } catch {
      // Ignore
    }
  }, [])

  const syncCompareDb = useCallback(async (propertyId: string, action: 'add' | 'remove' | 'clear') => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return
      if (action === 'clear') {
        await supabase.from('property_comparisons').delete().eq('user_id', user.id)
      } else if (action === 'remove') {
        await supabase
          .from('property_comparisons')
          .delete()
          .eq('user_id', user.id)
          .eq('property_id', propertyId)
      } else if (propertyId.length === 36) {
        await supabase
          .from('property_comparisons')
          .upsert({ user_id: user.id, property_id: propertyId })
      }
    } catch {
      // Non-blocking sync
    }
  }, [])

  const toggleCompare = useCallback(
    (item: PropertyCompareItem) => {
      setCompareNotice(null)
      setCompareItems((prev) => {
        const exists = prev.some((p) => p.id === item.id)
        if (exists) {
          void syncCompareDb(item.id, 'remove')
          return prev.filter((p) => p.id !== item.id)
        }
        if (prev.length >= MAX_COMPARE_ITEMS) {
          setCompareNotice(`You can compare up to ${MAX_COMPARE_ITEMS} properties at a time.`)
          return prev
        }
        void syncCompareDb(item.id, 'add')
        return [...prev, item]
      })
    },
    [syncCompareDb]
  )

  const removeFromCompare = useCallback(
    (id: string) => {
      setCompareItems((prev) => prev.filter((p) => p.id !== id))
      void syncCompareDb(id, 'remove')
    },
    [syncCompareDb]
  )

  const clearCompare = useCallback(() => {
    setCompareItems([])
    setCompareNotice(null)
    void syncCompareDb('', 'clear')
  }, [syncCompareDb])

  const isCompared = useCallback(
    (id: string) => compareItems.some((p) => p.id === id),
    [compareItems]
  )

  const hideFloatingTray =
    pathname?.startsWith('/owner') ||
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/compare')

  return (
    <CompareContext.Provider
      value={{
        compareItems,
        isCompared,
        toggleCompare,
        removeFromCompare,
        clearCompare,
        compareNotice,
        clearNotice: () => setCompareNotice(null),
        isModalOpen,
        openCompareModal: () => setIsModalOpen(true),
        closeCompareModal: () => setIsModalOpen(false),
        activePreferences,
        setActivePreferences,
      }}
    >
      {children}

      {/* Floating Comparison Bar (Persists Across Exploration & Details) */}
      {!hideFloatingTray && compareItems.length > 0 && (
        <div className="fixed bottom-20 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-44 z-40 pointer-events-none flex justify-center sm:justify-start">
          <div className="pointer-events-auto w-full sm:w-auto bg-[#0F2D4A] text-white rounded-2xl shadow-2xl border border-white/15 px-3.5 sm:px-4 py-2.5 flex flex-wrap items-center gap-2.5 sm:gap-3 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Layers className="w-4 h-4 text-[#10B981] shrink-0" />
              <span>Compare ({compareItems.length}/{MAX_COMPARE_ITEMS})</span>
            </div>

            <div className="hidden md:flex items-center gap-1.5 max-w-xs overflow-hidden">
              {compareItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded-full text-[11px] max-w-[130px]"
                >
                  <span className="truncate">{item.title}</span>
                  <button
                    type="button"
                    onClick={() => removeFromCompare(item.id)}
                    aria-label={`Remove ${item.title} from compare`}
                    className="text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsModalOpen(true)}
                className="font-bold text-xs py-1 px-3 cursor-pointer"
              >
                Compare Side-by-Side
              </Button>
              <Link
                href="/compare"
                className={buttonVariants({
                  variant: 'outline',
                  size: 'sm',
                  className: 'font-bold text-xs py-1 px-2.5 bg-white/10 text-white border-white/25 hover:bg-white/20 gap-1',
                })}
              >
                Full View <ArrowRight className="w-3 h-3" />
              </Link>
              <button
                type="button"
                onClick={clearCompare}
                className="text-xs font-semibold text-slate-200 hover:text-white underline px-1.5 py-1 cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      {compareNotice && (
        <div
          role="status"
          className="fixed bottom-36 sm:bottom-20 left-3 right-3 sm:left-4 sm:right-auto z-50 bg-amber-50 border border-amber-300 text-amber-900 px-3.5 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center justify-between gap-2 max-w-md"
        >
          <span>{compareNotice}</span>
          <button
            type="button"
            onClick={() => setCompareNotice(null)}
            aria-label="Dismiss comparison limit notification"
            className="cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <CompareModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        properties={compareItems}
        onRemove={removeFromCompare}
        onClearAll={clearCompare}
        preferences={activePreferences}
      />
    </CompareContext.Provider>
  )
}

export function useCompare(): CompareContextValue | null {
  return useContext(CompareContext)
}
