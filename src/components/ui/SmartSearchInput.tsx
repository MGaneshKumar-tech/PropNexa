'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Search, MapPin, Building2, Tag, X, Loader2 } from 'lucide-react'
import type { SearchSuggestionItem } from '@/app/api/search/suggestions/route'

interface SmartSearchInputProps {
  value: string
  onChange: (val: string) => void
  onSelectSuggestion: (suggestion: SearchSuggestionItem) => void
  placeholder?: string
  inputName?: string
  className?: string
  inputClassName?: string
}

export function SmartSearchInput({
  value,
  onChange,
  onSelectSuggestion,
  placeholder = 'e.g. Madurai land, House for rent, Coimbatore...',
  inputName,
  className = '',
  inputClassName = '',
}: SmartSearchInputProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<SearchSuggestionItem[]>([])
  const [activeIdx, setActiveIdx] = useState(-1)
  const [fetchFailed, setFetchFailed] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  useEffect(() => {
    if (!open) return

    const timer = setTimeout(async () => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setLoading(true)
      setFetchFailed(false)
      try {
        const res = await fetch(`/api/search/suggestions?q=${encodeURIComponent(value.trim())}`, {
          signal: controller.signal,
        })
        if (res.ok) {
          const data = await res.json()
          setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : [])
          setActiveIdx(-1)
        } else {
          setSuggestions([])
          setFetchFailed(true)
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setSuggestions([])
        setFetchFailed(true)
      } finally {
        if (abortRef.current === controller) {
          setLoading(false)
        }
      }
    }, 220)

    return () => {
      clearTimeout(timer)
      abortRef.current?.abort()
    }
  }, [value, open])

  const handleSelect = (item: SearchSuggestionItem) => {
    setOpen(false)
    onSelectSuggestion(item)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => Math.min(suggestions.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => Math.max(-1, i - 1))
    } else if (e.key === 'Enter' && activeIdx >= 0 && suggestions[activeIdx]) {
      e.preventDefault()
      handleSelect(suggestions[activeIdx])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          name={inputName}
          type="text"
          value={value}
          autoComplete="off"
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value)
            setOpen(true)
          }}
          onKeyDown={handleKeyDown}
          className={
            inputClassName ||
            'w-full pl-9 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]'
          }
        />
        {loading && (
          <Loader2 className="w-3.5 h-3.5 text-[#10B981] animate-spin absolute right-8 top-1/2 -translate-y-1/2" />
        )}
        {value && (
          <button
            type="button"
            aria-label="Clear search query"
            onClick={() => {
              onChange('')
              setOpen(true)
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 overflow-hidden max-h-72 overflow-y-auto">
          {fetchFailed ? (
            <div className="p-3 text-[11px] text-rose-700 font-medium">
              Suggestions temporarily unavailable — you can still submit your search normally.
            </div>
          ) : suggestions.length > 0 ? (
            <div className="py-1">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 border-b border-gray-50">
                {value.trim() ? 'Matching Categories, Locations & Types' : 'Popular Verified Searches'}
              </div>
              {suggestions.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    handleSelect(s)
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    idx === activeIdx ? 'bg-emerald-50 text-[#0F2D4A]' : 'hover:bg-slate-50 text-gray-700'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {s.kind === 'location' || s.kind === 'category_city' ? (
                      <MapPin className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                    ) : s.kind === 'category_deal' ? (
                      <Tag className="w-3.5 h-3.5 text-[#0F2D4A] shrink-0" />
                    ) : (
                      <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className="font-semibold truncate">{s.label}</span>
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">
                    {s.count} {s.count === 1 ? 'listing' : 'listings'}
                  </span>
                </button>
              ))}
            </div>
          ) : !loading && value.trim() ? (
            <div className="p-3 text-[11px] text-gray-500">
              No exact category or location shortcuts match &ldquo;{value.trim()}&rdquo;. Press Enter to search directly.
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
