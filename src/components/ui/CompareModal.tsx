'use client'

import React from 'react'
import Link from 'next/link'
import { X, Building2, ShieldCheck, MapPin, Check, ArrowRight, Scale } from 'lucide-react'
import { buttonVariants } from './Button'
import { Badge } from './Badge'

export interface PropertyCompareItem {
  id: string
  title: string
  category: string
  sub_category?: string
  listing_type: string
  price: number
  area_sqft?: number | null
  bedrooms?: number | null
  bathrooms?: number | null
  city: string
  locality?: string
  amenities?: string[]
  verification_stage?: string
  status?: string
  image_url?: string
  matching_score?: number
  is_demo?: boolean
}

interface CompareModalProps {
  isOpen: boolean
  onClose: () => void
  properties: PropertyCompareItem[]
  onRemove?: (id: string) => void
  onRemoveProperty?: (id: string) => void
}

export function CompareModal({ isOpen, onClose, properties, onRemove, onRemoveProperty }: CompareModalProps) {
  if (!isOpen) return null

  const handleRemove = (id: string) => {
    if (onRemove) onRemove(id)
    if (onRemoveProperty) onRemoveProperty(id)
  }

  const formatPrice = (price: number, type: string) => {
    const formatted = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price)
    if (type === 'rent') return `${formatted} / mo`
    if (type === 'lease') return `${formatted} / yr`
    return formatted
  }

  // Detect similarities and differences
  const allSameCategory = properties.length > 1 && properties.every((p) => p.category === properties[0].category)
  const allSameType = properties.length > 1 && properties.every((p) => p.listing_type === properties[0].listing_type)
  const allSameCity = properties.length > 1 && properties.every((p) => p.city === properties[0].city)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-6xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-gray-200 p-6 sm:p-8 space-y-6">
        
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div>
            <Badge variant="mint" className="mb-1 gap-1">
              <Scale className="w-3.5 h-3.5 text-[#10B981]" /> Property Comparison Matrix (Up to 4)
            </Badge>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F2D4A]">
              Side-by-Side Property Comparison ({properties.length} of 4)
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {properties.length === 0 ? (
          <div className="text-center py-12 space-y-4">
            <Building2 className="w-12 h-12 text-gray-300 mx-auto" />
            <p className="text-sm text-gray-600 font-semibold">No properties selected for comparison yet.</p>
            <p className="text-xs text-gray-400">Click &quot;Compare&quot; on property cards to compare specifications side-by-side (Max 4).</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Highlights Bar */}
            {properties.length > 1 && (
              <div className="p-3 bg-slate-50 border border-gray-200 rounded-xl text-xs flex flex-wrap gap-3 items-center text-gray-600">
                <span className="font-bold text-[#0F2D4A]">Quick Insights:</span>
                {allSameCity && <Badge variant="mint">Same City ({properties[0].city})</Badge>}
                {allSameCategory && <Badge variant="neutral">Same Category ({properties[0].category})</Badge>}
                {allSameType && <Badge variant="neutral">Same Transaction ({properties[0].listing_type.toUpperCase()})</Badge>}
                {!allSameCity && <span className="text-amber-700">Different Cities</span>}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider">
                    <th className="p-3 bg-gray-50 w-40">Feature</th>
                    {properties.map((item) => (
                      <th key={item.id} className="p-3 bg-slate-50 min-w-[210px] max-w-[240px]">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-extrabold text-[#0F2D4A]">{item.title}</span>
                          <button
                            onClick={() => handleRemove(item.id)}
                            className="text-gray-400 hover:text-red-500 p-1 shrink-0"
                            title="Remove from comparison"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  <tr>
                    <td className="p-3 font-semibold text-gray-500 bg-gray-50">Price / Rate</td>
                    {properties.map((item) => (
                      <td key={item.id} className="p-3 font-black text-sm text-[#0F2D4A]">
                        {formatPrice(item.price, item.listing_type)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-gray-500 bg-gray-50">Location</td>
                    {properties.map((item) => (
                      <td key={item.id} className="p-3">
                        <span className="flex items-center gap-1 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-[#10B981]" /> {item.city} {item.locality ? `(${item.locality})` : ''}
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-gray-500 bg-gray-50">Built-Up Area</td>
                    {properties.map((item) => (
                      <td key={item.id} className="p-3 font-bold">
                        {item.area_sqft && item.area_sqft > 0
                          ? `${item.area_sqft.toLocaleString('en-IN')} sq.ft`
                          : 'Not provided'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-gray-500 bg-gray-50">Bedrooms / Baths</td>
                    {properties.map((item) => (
                      <td key={item.id} className="p-3">
                        {item.bedrooms && item.bedrooms > 0 ? `${item.bedrooms} BHK` : 'Not provided'} •{' '}
                        {item.bathrooms && item.bathrooms > 0 ? `${item.bathrooms} Bath` : 'Not provided'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-gray-500 bg-gray-50">Category & Type</td>
                    {properties.map((item) => (
                      <td key={item.id} className="p-3 capitalize">
                        <Badge variant="neutral">{item.category} ({item.listing_type})</Badge>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-gray-500 bg-gray-50">Amenities</td>
                    {properties.map((item) => (
                      <td key={item.id} className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {(item.amenities && item.amenities.length > 0) ? (
                            item.amenities.slice(0, 4).map((a, i) => (
                              <span key={i} className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px]">
                                {a}
                              </span>
                            ))
                          ) : (
                            <span className="text-gray-400">None specified</span>
                          )}
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-gray-500 bg-gray-50">Listing Info</td>
                    {properties.map((item) => (
                      <td key={item.id} className="p-3">
                        <Badge variant="mint" className="text-[10px]">
                          Owner-submitted listing
                        </Badge>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-gray-500 bg-gray-50">Action</td>
                    {properties.map((item) => (
                      <td key={item.id} className="p-3">
                        <Link
                          href={`/property/${item.id}`}
                          className={buttonVariants({ variant: 'primary', size: 'sm', className: 'w-full font-bold' })}
                        >
                          View Details
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
