
'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Sparkles,
  Calculator,
  Compass,
  Layers,
  CalendarCheck,
  CheckCircle2,
  ArrowRight,
  Sliders,
  Check,
  Scale,
  GitCompare,
  Clock,
  ShieldCheck,
  Building2,
  AlertCircle
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import {
  evaluatePropertyMatch,
  PropertyListing,
  CustomerRequirement,
  DEFAULT_MCDM_WEIGHTS
} from '@/lib/algorithms/mcdmRecommendation.ts'
import { calculateJaccardSimilarity } from '@/lib/algorithms/similarityDetection.ts'
import { doIntervalsOverlap } from '@/lib/algorithms/intervalOverlap.ts'

export default function HowItWorksPage() {
  // Interactive MCDM Calculator Sandbox State
  const [calcBudget, setCalcBudget] = useState(35000)
  const [calcPropPrice, setCalcPropPrice] = useState(32000)
  const [calcFlexible, setCalcFlexible] = useState(false)
  const [calcReqLocality, setCalcReqLocality] = useState('Adyar')
  const [calcPropLocality, setCalcPropLocality] = useState('Adyar')
  const [calcReqBHK, setCalcReqBHK] = useState(3)
  const [calcPropBHK, setCalcPropBHK] = useState(3)
  const [calcReqType, setCalcReqType] = useState('Apartment')
  const [calcPropType, setCalcPropType] = useState('Apartment')
  const [calcReqAmenities, setCalcReqAmenities] = useState<string[]>(['Gym', 'Power Backup', 'Security'])
  const [calcPropAmenities, setCalcPropAmenities] = useState<string[]>(['Gym', 'Power Backup', 'Security', 'Swimming Pool'])

  // Run real-time MCDM calculation
  const sandboxProperty: PropertyListing = {
    id: 'sandbox-prop',
    title: 'Demonstration Property Listing',
    category: 'residential',
    sub_category: calcPropType,
    listing_type: 'rent',
    price: calcPropPrice,
    area_sqft: 1650,
    bedrooms: calcPropBHK,
    bathrooms: 2,
    city: 'Chennai',
    locality: calcPropLocality,
    amenities: calcPropAmenities,
    status: 'published',
  }

  const sandboxRequirement: CustomerRequirement = {
    transaction_type: 'rent',
    category: 'residential',
    property_type: calcReqType,
    city: 'Chennai',
    locality: calcReqLocality,
    max_budget: calcBudget,
    flexible_budget: calcFlexible,
    bedrooms: calcReqBHK,
    amenities: calcReqAmenities,
  }

  const liveEvaluation = evaluatePropertyMatch(sandboxProperty, sandboxRequirement)

  // Interval overlap test state
  const [apptAStart, setApptAStart] = useState('10:00')
  const [apptAEnd, setApptAEnd] = useState('11:00')
  const [apptBStart, setApptBStart] = useState('10:30')
  const [apptBEnd, setApptBEnd] = useState('11:30')

  let hasOverlap = false
  let overlapError = ''
  try {
    const d1 = new Date(`2026-11-01T${apptAStart}:00Z`)
    const d2 = new Date(`2026-11-01T${apptAEnd}:00Z`)
    const d3 = new Date(`2026-11-01T${apptBStart}:00Z`)
    const d4 = new Date(`2026-11-01T${apptBEnd}:00Z`)

    if (d1 >= d2 || d3 >= d4) {
      overlapError = 'Start time must be strictly before end time.'
    } else {
      hasOverlap = doIntervalsOverlap(
        { startTime: d1, endTime: d2 },
        { startTime: d3, endTime: d4 }
      )
    }
  } catch (err: unknown) {
    overlapError = 'Invalid time selection'
  }

  // Jaccard interactive test
  const demoSetA = ['Gym', 'Swimming Pool', 'Security', 'Power Backup']
  const demoSetB = ['Gym', 'Security', 'Clubhouse', 'Children Play Area']
  const jaccardScore = calculateJaccardSimilarity(demoSetA, demoSetB)

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
        
        {/* HEADER SECTION */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <Badge variant="mint" className="mx-auto w-fit gap-1 text-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
            Algorithm Architecture & Transparency
          </Badge>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-[#0F2D4A] tracking-tight">
            How PropNexa Works
          </h1>
          <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
            PropNexa replaces opaque black-box recommendations with deterministic, mathematically verifiable algorithms. Every property recommendation score, similarity index, and visit reservation is calculated transparently from verifiable criteria.
          </p>
        </div>

        {/* 1. PRIMARY ALGORITHM: MCDM & WSM */}
        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0F2D4A] text-white flex items-center justify-center font-bold">
              1
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F2D4A]">
                Multi-Criteria Decision-Making (MCDM) & Weighted Sum Model
              </h2>
              <p className="text-xs text-gray-500">
                Evaluating multi-dimensional preferences into normalized matching percentages
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="p-4 bg-white rounded-2xl border border-gray-200 shadow-xs text-center space-y-2">
              <span className="text-2xl font-extrabold text-[#10B981]">30%</span>
              <h3 className="text-xs font-bold text-[#0F2D4A]">Location</h3>
              <p className="text-[11px] text-gray-500">Locality & City exact alignment vs geographic radius</p>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-gray-200 shadow-xs text-center space-y-2">
              <span className="text-2xl font-extrabold text-[#10B981]">30%</span>
              <h3 className="text-xs font-bold text-[#0F2D4A]">Budget</h3>
              <p className="text-[11px] text-gray-500">Strict maximum budget limit or flexible graduated curve</p>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-gray-200 shadow-xs text-center space-y-2">
              <span className="text-2xl font-extrabold text-[#0F2D4A]">15%</span>
              <h3 className="text-xs font-bold text-[#0F2D4A]">Property Type</h3>
              <p className="text-[11px] text-gray-500">Apartment, Villa, House, Office, or Land compatibility</p>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-gray-200 shadow-xs text-center space-y-2">
              <span className="text-2xl font-extrabold text-[#0F2D4A]">15%</span>
              <h3 className="text-xs font-bold text-[#0F2D4A]">Bedrooms</h3>
              <p className="text-[11px] text-gray-500">BHK room configuration distance penalty formula</p>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-gray-200 shadow-xs text-center space-y-2">
              <span className="text-2xl font-extrabold text-teal-600">10%</span>
              <h3 className="text-xs font-bold text-[#0F2D4A]">Amenities</h3>
              <p className="text-[11px] text-gray-500">Set-theoretic percentage of requested amenities fulfilled</p>
            </div>
          </div>

          {/* Mathematical Formula Card */}
          <Card className="border-teal-100 bg-[#D1F7E7]/20">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center gap-2 font-bold text-[#0F2D4A] text-sm">
                <Scale className="w-4 h-4 text-[#10B981]" />
                Mathematical Formulation:
              </div>
              <div className="bg-white p-4 rounded-xl font-mono text-xs sm:text-sm text-gray-800 border border-gray-200 overflow-x-auto shadow-xs">
                Final Match Score = ∑ (Weight_i × Score_i) = (0.30 × S_location) + (0.30 × S_budget) + (0.15 × S_type) + (0.15 × S_bedrooms) + (0.10 × S_amenities)
              </div>
              <p className="text-xs text-gray-600">
                <strong>Mandatory Invariant Filter:</strong> If a property violates mandatory criteria (transaction type mismatch, category mismatch, or exceeding strict budget when flexible_budget is false), the property receives a score of 0 and is excluded from exact recommendations.
              </p>
            </CardContent>
          </Card>
        </section>

        {/* 2. INTERACTIVE ALGORITHM SANDBOX */}
        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#10B981] text-[#0F2D4A] flex items-center justify-center font-bold">
              2
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F2D4A]">
                Interactive Live Recommendation Sandbox
              </h2>
              <p className="text-xs text-gray-500">
                Adjust criteria below to see the Weighted Sum Model evaluate scores in real-time
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Column: Interactive Controls */}
            <div className="lg:col-span-7 space-y-4 bg-white p-6 rounded-2xl border border-gray-200 shadow-xs">
              <h3 className="text-sm font-bold text-[#0F2D4A] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#10B981]" /> Customer Preferences & Property Attributes
              </h3>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Customer Max Budget (₹)</label>
                  <input
                    type="number"
                    value={calcBudget}
                    onChange={(e) => setCalcBudget(Number(e.target.value))}
                    className="w-full p-2 border border-gray-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Property Listing Price (₹)</label>
                  <input
                    type="number"
                    value={calcPropPrice}
                    onChange={(e) => setCalcPropPrice(Number(e.target.value))}
                    className="w-full p-2 border border-gray-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  id="calcFlexible"
                  checked={calcFlexible}
                  onChange={(e) => setCalcFlexible(e.target.checked)}
                  className="rounded text-[#10B981]"
                />
                <label htmlFor="calcFlexible" className="text-gray-700 font-medium">
                  Allow Flexible Budget (Grace penalty curve up to 50% above budget)
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs pt-2">
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Customer Locality</label>
                  <select
                    value={calcReqLocality}
                    onChange={(e) => setCalcReqLocality(e.target.value)}
                    className="w-full p-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="Adyar">Adyar (Chennai)</option>
                    <option value="OMR">OMR (Chennai)</option>
                    <option value="Anna Nagar">Anna Nagar (Chennai)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Property Locality</label>
                  <select
                    value={calcPropLocality}
                    onChange={(e) => setCalcPropLocality(e.target.value)}
                    className="w-full p-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="Adyar">Adyar (Chennai)</option>
                    <option value="OMR">OMR (Chennai)</option>
                    <option value="Anna Nagar">Anna Nagar (Chennai)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs pt-2">
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Requested BHK</label>
                  <select
                    value={calcReqBHK}
                    onChange={(e) => setCalcReqBHK(Number(e.target.value))}
                    className="w-full p-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value={1}>1 BHK</option>
                    <option value={2}>2 BHK</option>
                    <option value={3}>3 BHK</option>
                    <option value={4}>4 BHK</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-gray-700 block mb-1">Property Bedrooms</label>
                  <select
                    value={calcPropBHK}
                    onChange={(e) => setCalcPropBHK(Number(e.target.value))}
                    className="w-full p-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value={1}>1 BHK</option>
                    <option value={2}>2 BHK</option>
                    <option value={3}>3 BHK</option>
                    <option value={4}>4 BHK</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Right Column: Live Calculated Score Output */}
            <div className="lg:col-span-5 bg-[#0F2D4A] text-white p-6 rounded-2xl shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-[#10B981] font-bold">WSM Calculation Result</span>
                <Badge variant={liveEvaluation.isEligible ? 'mint' : 'danger'} className="text-[10px]">
                  {liveEvaluation.isEligible ? 'Eligible Match' : 'Ineligible'}
                </Badge>
              </div>

              <div className="text-center py-4 space-y-1">
                <div className="text-5xl font-black text-[#10B981]">
                  {liveEvaluation.score}%
                </div>
                <div className="text-xs text-gray-300">Total Weighted Matching Score</div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-700 text-xs">
                <div className="flex justify-between items-center text-gray-300">
                  <span>Location (30%):</span>
                  <span className="font-bold text-white">{liveEvaluation.criteriaScores.location} / 100</span>
                </div>
                <div className="flex justify-between items-center text-gray-300">
                  <span>Budget (30%):</span>
                  <span className="font-bold text-white">{liveEvaluation.criteriaScores.budget} / 100</span>
                </div>
                <div className="flex justify-between items-center text-gray-300">
                  <span>Property Type (15%):</span>
                  <span className="font-bold text-white">{liveEvaluation.criteriaScores.propertyType} / 100</span>
                </div>
                <div className="flex justify-between items-center text-gray-300">
                  <span>Bedrooms (15%):</span>
                  <span className="font-bold text-white">{liveEvaluation.criteriaScores.bedrooms} / 100</span>
                </div>
                <div className="flex justify-between items-center text-gray-300">
                  <span>Amenities (10%):</span>
                  <span className="font-bold text-white">{liveEvaluation.criteriaScores.amenities} / 100</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-700">
                <p className="text-[11px] text-gray-300 leading-relaxed italic">
                  &ldquo;{liveEvaluation.explanation}&rdquo;
                </p>
              </div>
            </div>

          </div>
        </section>

        {/* 3. REVERSE PROPERTY MATCHING */}
        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0F2D4A] text-white flex items-center justify-center font-bold">
              3
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F2D4A]">
                Reverse Property Requirement Matching
              </h2>
              <p className="text-xs text-gray-500">
                Empowering property owners to proactively discover qualified seeker requirements
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-white p-6 rounded-2xl border border-gray-200">
            <div className="space-y-4 text-xs text-gray-600 leading-relaxed">
              <p>
                Conventional real estate portals only provide one-directional search: customers browse listings. In PropNexa, we reuse the <strong>Weighted Sum Model</strong> in reverse.
              </p>
              <div className="space-y-2">
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span><strong>Zero Logic Duplication:</strong> The reverse matching engine applies the exact same scoring formulas, comparing owner listing attributes against customer preferences.</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span><strong>Owner Proactivity:</strong> Owners can view a ranked list of customer requirements matching their specific property, allowing faster occupancy and targeted communication.</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  <span><strong>Privacy Enforcement:</strong> Customer private contact details remain protected behind secure enquiry workflows until consensual communication is initiated.</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 space-y-3 font-mono text-xs">
              <div className="text-[#0F2D4A] font-bold">Reverse Flow:</div>
              <div className="p-2 bg-white rounded border border-gray-200">Owner Listing [OMR 3BHK @ ₹32k]</div>
              <div className="text-center text-gray-400">⬇ Evaluated via MCDM Engine</div>
              <div className="p-2 bg-[#D1F7E7] text-[#0F2D4A] rounded border border-[#10B981]">Customer Req #104 [OMR 3BHK &lt;= ₹35k] ➜ 95% Match</div>
              <div className="p-2 bg-slate-100 text-gray-600 rounded">Customer Req #88 [Velachery 2BHK &lt;= ₹28k] ➜ 48% Match</div>
            </div>
          </div>
        </section>

        {/* 4. JACCARD SIMILARITY & DUPLICATE DETECTION */}
        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#10B981] text-[#0F2D4A] flex items-center justify-center font-bold">
              4
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F2D4A]">
                Jaccard Similarity & Weighted Duplicate Detection
              </h2>
              <p className="text-xs text-gray-500">
                Set-theoretic amenity evaluation and multi-attribute property similarity
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-gray-200">
              <CardHeader>
                <CardTitle className="text-base text-[#0F2D4A]">Jaccard Similarity Coefficient</CardTitle>
                <CardDescription className="text-xs">
                  Measures amenity set intersection over union
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs text-gray-600">
                <div className="bg-slate-50 p-3 rounded-lg font-mono text-xs text-slate-800 border">
                  J(A, B) = |A ∩ B| / |A ∪ B|
                </div>
                <div className="space-y-1">
                  <div><strong>Listing A Amenities:</strong> {demoSetA.join(', ')}</div>
                  <div><strong>Listing B Amenities:</strong> {demoSetB.join(', ')}</div>
                  <div><strong>Intersection (2):</strong> Gym, Security</div>
                  <div><strong>Union (6):</strong> Gym, Pool, Security, Power Backup, Clubhouse, Play Area</div>
                  <div className="text-[#10B981] font-bold pt-1">
                    Jaccard Index = 2 / 6 = {(jaccardScore * 100).toFixed(1)}%
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-gray-200">
              <CardHeader>
                <CardTitle className="text-base text-[#0F2D4A]">Weighted Attribute Similarity</CardTitle>
                <CardDescription className="text-xs">
                  Flags potential duplicate listings (threshold &gt;= 85%)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-gray-600">
                <p>
                  Combines normalized relative numeric differences across location, price, category, built-up area, and bedrooms with Jaccard amenity scores.
                </p>
                <div className="p-3 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600" /> Administrative Review Flag:
                  </div>
                  <p className="text-[11px]">
                    High similarity is an indicator for moderator review, not definitive proof of fraud. Listings are flagged for human review, never automatically deleted.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 5. INTERVAL OVERLAP DETECTION */}
        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0F2D4A] text-white flex items-center justify-center font-bold">
              5
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F2D4A]">
                Interval Overlap Detection for Visit Scheduling
              </h2>
              <p className="text-xs text-gray-500">
                Conflict-free property visit booking enforced at both algorithm and PostgreSQL trigger levels
              </p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs space-y-6">
            <div className="space-y-2 text-xs text-gray-600">
              <p>
                Two appointments <strong>Interval A [StartA, EndA]</strong> and <strong>Interval B [StartB, EndB]</strong> overlap if and only if:
              </p>
              <div className="bg-slate-50 p-3 rounded-lg font-mono text-sm font-bold text-[#0F2D4A] border">
                StartA &lt; EndB AND StartB &lt; EndA
              </div>
            </div>

            {/* Interactive Conflict Checker */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-slate-50 rounded-xl border border-gray-200">
              <div className="space-y-3 text-xs">
                <div className="font-bold text-[#0F2D4A]">Existing Visit Interval A:</div>
                <div className="flex gap-2 items-center">
                  <input
                    type="time"
                    value={apptAStart}
                    onChange={(e) => setApptAStart(e.target.value)}
                    className="p-1.5 border rounded bg-white"
                  />
                  <span>to</span>
                  <input
                    type="time"
                    value={apptAEnd}
                    onChange={(e) => setApptAEnd(e.target.value)}
                    className="p-1.5 border rounded bg-white"
                  />
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="font-bold text-[#0F2D4A]">Proposed Visit Interval B:</div>
                <div className="flex gap-2 items-center">
                  <input
                    type="time"
                    value={apptBStart}
                    onChange={(e) => setApptBStart(e.target.value)}
                    className="p-1.5 border rounded bg-white"
                  />
                  <span>to</span>
                  <input
                    type="time"
                    value={apptBEnd}
                    onChange={(e) => setApptBEnd(e.target.value)}
                    className="p-1.5 border rounded bg-white"
                  />
                </div>
              </div>
            </div>

            <div className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2 border ${
              overlapError
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : hasOverlap
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}>
              {overlapError ? (
                <>⚠️ {overlapError}</>
              ) : hasOverlap ? (
                <>❌ Conflict Detected: Interval B overlaps with scheduled Interval A. Reservation is blocked.</>
              ) : (
                <>✅ Zero Conflict: Intervals are non-overlapping. Appointment reservation permitted.</>
              )}
            </div>
          </div>
        </section>

        {/* BOTTOM CTA */}
        <div className="text-center py-8 bg-[#0F2D4A] rounded-3xl text-white p-8 space-y-4">
          <h2 className="text-2xl sm:text-3xl font-extrabold">Experience Intelligent Matching</h2>
          <p className="text-xs sm:text-sm text-gray-300 max-w-xl mx-auto">
            Test these algorithms live on actual properties or submit your requirement to receive verified match scores.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/explore"
              className={buttonVariants({ variant: 'primary', size: 'lg', className: 'font-bold gap-2' })}
            >
              Explore Properties <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/register"
              className={buttonVariants({
                variant: 'outline',
                size: 'lg',
                className: 'font-bold bg-white/10 text-white border-white/20 hover:bg-white/20',
              })}
            >
              Create Free Account
            </Link>
          </div>
        </div>

      </main>

      <Footer />
    </div>
  )
}
