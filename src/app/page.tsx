import React from 'react'
import Link from 'next/link'
import { Metadata } from 'next'
import { 
  Building2, 
  Search, 
  ShieldCheck, 
  Sparkles, 
  CheckCircle2, 
  MapPin, 
  Home as HomeIcon, 
  Briefcase, 
  TreePine, 
  ArrowRight,
  UserCheck,
  FileCheck,
  HelpCircle,
  Lock,
  Warehouse,
  BarChart3,
  Layers,
  CalendarCheck,
  SlidersHorizontal,
  GitCompare,
  FileText,
  Clock
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { PropertyCard, PropertyItem } from '@/components/ui/PropertyCard'
import { FeaturedListingsSection } from '@/components/ui/FeaturedListingsSection'
import { ScrollReveal } from '@/components/ui/ScrollReveal'

export const metadata: Metadata = {
  title: 'PropNexa — Intelligent Property Discovery & Document Analysis Platform',
  description: 'Multi-Criteria Decision-Making (MCDM) property recommendations, reverse matching, OCR document analysis, Jaccard similarity screening, and conflict-free visit scheduling.',
}

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden hero-gradient pt-12 pb-20 lg:pt-20 lg:pb-28 border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              
              {/* Left Column: Hero Copy */}
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 bg-[#D1F7E7] text-[#0F2D4A] px-4 py-1.5 rounded-full text-xs font-bold tracking-wide border border-[#10B981]/30">
                  <Sparkles className="w-4 h-4 text-[#10B981]" />
                  <span>Property + Next-Generation Technology</span>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#0F2D4A] tracking-tight leading-[1.14]">
                  Intelligent Property Matching.<br />
                  <span className="text-[#10B981]">Multi-Criteria Ranking.</span><br />
                  Conflict-Free Scheduling.
                </h1>

                <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal">
                  PropNexa evaluates multi-attribute tradeoffs using the Weighted Sum Model (WSM), connects owners with seekers via reverse requirement matching, flags duplicate listings with Jaccard similarity, and guarantees concurrency-safe visit bookings.
                </p>

                {/* Hero Search Box */}
                <form action="/explore" method="GET" className="bg-white p-3 sm:p-4 rounded-2xl shadow-xl border border-gray-100/80 max-w-2xl mx-auto lg:mx-0 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="relative">
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 ml-1">Location</label>
                      <div className="flex items-center bg-gray-50 rounded-xl px-3 py-2 border border-gray-200">
                        <MapPin className="w-4 h-4 text-[#10B981] mr-2 shrink-0" />
                        <input
                          name="q"
                          type="text"
                          placeholder="Adyar, Chennai, Bangalore..."
                          className="w-full text-xs bg-transparent focus:outline-none text-gray-800 placeholder-gray-400 font-medium"
                        />
                      </div>
                    </div>

                      <div className="relative">
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 ml-1">Category</label>
                      <select name="category" className="w-full text-xs bg-gray-50 rounded-xl px-3 py-2 border border-gray-200 focus:outline-none text-gray-800 font-medium cursor-pointer">
                        <option value="all">All Categories</option>
                        <option value="residential">Residential</option>
                        <option value="commercial">Commercial</option>
                        <option value="land">Plots & Land</option>
                      </select>
                    </div>

                    <div className="relative">
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 ml-1">Listing Type</label>
                      <select name="type" className="w-full text-xs bg-gray-50 rounded-xl px-3 py-2 border border-gray-200 focus:outline-none text-gray-800 font-medium cursor-pointer">
                        <option value="all">All Types</option>
                        <option value="rent">For Rent</option>
                        <option value="sale">For Sale</option>
                        <option value="lease">Long Lease</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button type="submit" variant="secondary" size="lg" className="flex-1 font-bold shadow-md gap-2">
                      <Search className="w-5 h-5" />
                      Search Properties
                    </Button>
                    <Link
                      href="/how-it-works"
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'lg',
                        className: 'font-bold border-[#0F2D4A]/20 text-[#0F2D4A] gap-1.5',
                      })}
                    >
                      <SlidersHorizontal className="w-4 h-4 text-[#10B981]" />
                      Algorithm Sandbox
                    </Link>
                  </div>
                </form>

                {/* Algorithmic Highlights */}
                <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs text-gray-600 font-semibold">
                  <div className="flex items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4 text-[#10B981]" />
                    <span>MCDM Weighted Sum Model</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <GitCompare className="w-4 h-4 text-[#10B981]" />
                    <span>Reverse Requirement Matching</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CalendarCheck className="w-4 h-4 text-[#10B981]" />
                    <span>Interval Overlap Booking</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Interactive Algorithmic Matching Preview */}
              <div className="lg:col-span-5 relative">
                <ScrollReveal delayMs={120}>
                  <div className="relative mx-auto max-w-md lg:max-w-none">
                    <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-[#10B981] to-[#0F2D4A] opacity-15 blur-xl" />
                    
                    <div className="relative bg-white rounded-3xl p-6 shadow-2xl border border-gray-100 space-y-5">
                      <div className="flex items-center justify-between">
                        <Badge variant="mint" className="gap-1 font-bold">
                          <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                          Illustrative WSM Preview
                        </Badge>
                        <span className="text-[11px] text-gray-400 font-mono font-bold">MCDM WEIGHTS: 100%</span>
                      </div>

                      <div className="bg-gradient-to-br from-[#0F2D4A] to-[#17426B] rounded-2xl p-5 text-white space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#10B981] block">
                          Deterministic Multi-Criteria Scoring
                        </span>
                        <p className="text-lg font-extrabold leading-snug">
                          Transparent Weighted Sum Ranking on Live Listings
                        </p>
                        <p className="text-xs text-slate-300">
                          Every published property is evaluated across 5 transparent criteria without opaque AI black boxes.
                        </p>
                      </div>

                      {/* MCDM Evaluation Breakdown */}
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2.5 text-xs">
                        <div className="font-bold text-[#0F2D4A] flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <SlidersHorizontal className="w-4 h-4 text-[#10B981]" />
                            Configured WSM Criteria
                          </span>
                          <span className="text-[#10B981] font-extrabold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            Total: 100%
                          </span>
                        </div>
                        <div className="space-y-1.5 pt-1 text-gray-600 font-medium">
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> Location (City & Locality)
                            </span>
                            <span className="font-bold text-gray-900">Weight 30%</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> Budget Fit
                            </span>
                            <span className="font-bold text-gray-900">Weight 30%</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> Property Type
                            </span>
                            <span className="font-bold text-gray-900">Weight 15%</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> Bedrooms
                            </span>
                            <span className="font-bold text-gray-900">Weight 15%</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> Amenities Overlap
                            </span>
                            <span className="font-bold text-gray-900">Weight 10%</span>
                          </div>
                        </div>
                      </div>

                      {/* Booking Safety Footer */}
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-100">
                        <span className="text-gray-500 font-medium">Visit Scheduling Guard:</span>
                        <span className="font-extrabold bg-emerald-50 text-[#10B981] px-2.5 py-1 rounded-lg flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> 180-Min Owner Buffer
                        </span>
                      </div>
                    </div>
                  </div>
                </ScrollReveal>
              </div>

            </div>
          </div>
        </section>

        {/* PROBLEM vs PROPNEXA SOLUTION */}
        <section className="py-16 bg-white border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <Badge variant="primary">Algorithmic PropTech</Badge>
              <h2 className="text-3xl font-extrabold text-[#0F2D4A]">Why PropNexa Outperforms Conventional Portals</h2>
              <p className="text-sm text-gray-600">
                Traditional property listing sites force manual scrolling through unfiltered ads, permit phantom duplicates, and leave visit scheduling to chaotic phone tag. PropNexa solves this with algorithmic intelligence.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
              {/* Old Traditional Approach */}
              <div className="bg-red-50/50 p-6 sm:p-8 rounded-3xl border border-red-100 space-y-4">
                <div className="flex items-center gap-2 text-red-700 font-bold text-lg">
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600">✕</div>
                  <span>Conventional Real-Estate Portals</span>
                </div>
                <ul className="space-y-3 text-xs sm:text-sm text-gray-700">
                  <li className="flex items-start gap-2.5">
                    <span className="text-red-500 font-bold mt-0.5">•</span>
                    <span><strong>Rigid Binary Filters:</strong> A listing ₹100 over budget or in an adjacent sector is completely hidden even if it is a 99% match.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="text-red-500 font-bold mt-0.5">•</span>
                    <span><strong>Unregulated Duplicates:</strong> Multiple brokers repost the same property with conflicting prices and misleading details.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="text-red-500 font-bold mt-0.5">•</span>
                    <span><strong>One-Way Discovery:</strong> Owners must sit passively waiting for inquiries instead of matching with active seekers.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="text-red-500 font-bold mt-0.5">•</span>
                    <span><strong>Scheduling Chaos:</strong> Double-booked visits and no real-time overlap enforcement.</span>
                  </li>
                </ul>
              </div>

              {/* PropNexa Solution */}
              <div className="bg-emerald-50/60 p-6 sm:p-8 rounded-3xl border border-emerald-100 space-y-4">
                <div className="flex items-center gap-2 text-[#0F2D4A] font-bold text-lg">
                  <div className="w-8 h-8 rounded-full bg-[#10B981] text-white flex items-center justify-center font-extrabold">✓</div>
                  <span>The PropNexa Algorithmic Standard</span>
                </div>
                <ul className="space-y-3 text-xs sm:text-sm text-gray-700">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span><strong>Weighted Multi-Criteria Decision-Making (WSM):</strong> Ranks properties by balancing location, budget, layout, and amenities transparently.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span><strong>Jaccard Similarity & Duplicate Detection:</strong> Compares amenity sets and weighted attributes to flag suspicious duplicates for admin review.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span><strong>Bi-Directional Reverse Matching:</strong> Owners proactively connect with qualified seekers whose submitted requirements align with their property.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span><strong>Database Interval Overlap Enforcement:</strong> Concurrency-safe calendar booking prevents overlapping appointments.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ALGORITHM HIGHLIGHTS SECTION */}
        <section className="py-20 bg-[#0F2D4A] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <Badge variant="emerald" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30">
                Core Engineering Contribution
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
                Four Algorithmic Pillars Powering PropNexa
              </h2>
              <p className="text-sm text-slate-300">
                Designed and implemented as pure mathematical models without requiring external paid APIs or opaque machine learning models.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-14">
              {/* Algorithm 1: MCDM WSM */}
              <div className="bg-slate-800/90 p-6 rounded-2xl border border-slate-700/80 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#10B981]/20 text-[#10B981] flex items-center justify-center font-extrabold">
                    <SlidersHorizontal className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-white">1. Weighted Sum Model (WSM)</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Evaluates multi-attribute tradeoffs: Location (30%), Budget (30%), Property Type (15%), Bedrooms (15%), and Amenities (10%).
                  </p>
                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-700 text-[11px] font-mono text-[#10B981]">
                    Score = Σ(w_i × s_i)
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">Strict invariants filter invalid transaction types.</span>
              </div>

              {/* Algorithm 2: Reverse Matching */}
              <div className="bg-slate-800/90 p-6 rounded-2xl border border-slate-700/80 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#10B981]/20 text-[#10B981] flex items-center justify-center font-extrabold">
                    <GitCompare className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-white">2. Reverse Matching</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Reuses MCDM scoring logic in the opposite direction, allowing property owners to discover customer requirement profiles.
                  </p>
                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-700 text-[11px] font-mono text-[#10B981]">
                    Match = WSM(Listing, Reqs)
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">Privacy-first contact and inquiry workflow.</span>
              </div>

              {/* Algorithm 3: Jaccard & Attribute Similarity */}
              <div className="bg-slate-800/90 p-6 rounded-2xl border border-slate-700/80 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#10B981]/20 text-[#10B981] flex items-center justify-center font-extrabold">
                    <Layers className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-white">3. Similarity & Duplicates</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Computes Jaccard amenity set overlap and combines weighted price, location, and area deltas to flag duplicate listings (&ge;80%).
                  </p>
                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-700 text-[11px] font-mono text-[#10B981]">
                    J(A,B) = |A ∩ B| / |A ∪ B|
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">Neutral duplicate flagging for admin moderation.</span>
              </div>

              {/* Algorithm 4: Interval Overlap Detection */}
              <div className="bg-slate-800/90 p-6 rounded-2xl border border-slate-700/80 space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#10B981]/20 text-[#10B981] flex items-center justify-center font-extrabold">
                    <CalendarCheck className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-white">4. Interval Overlap Scheduling</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Evaluates mathematical booking conflicts and enforces concurrency-safe reservation locks at the PostgreSQL database level.
                  </p>
                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-700 text-[11px] font-mono text-[#10B981]">
                    StartA &lt; EndB ∧ StartB &lt; EndA
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">Guarantees zero overlapping appointments.</span>
              </div>
            </div>

            <div className="mt-12 text-center">
              <Link
                href="/how-it-works"
                className={buttonVariants({ variant: 'secondary', size: 'lg', className: 'font-bold gap-2 shadow-lg' })}
              >
                <SlidersHorizontal className="w-4 h-4" />
                Test Live Algorithm Sandbox on /how-it-works
              </Link>
            </div>
          </div>
        </section>

        {/* PROPERTY CATEGORIES SECTION */}
        <section className="py-16 bg-[#FAFCFB] border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <Badge variant="mint">Asset Versatility</Badge>
              <h2 className="text-3xl font-extrabold text-[#0F2D4A]">Explore Multi-Category Asset Classes</h2>
              <p className="text-sm text-gray-600">
                Discover properties across Sale, Rent, and Long-Term Lease across all major property sectors.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-12">
              <Card className="hover:border-[#10B981] transition-all group hover:-translate-y-1">
                <CardHeader>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mb-3 group-hover:bg-[#10B981] group-hover:text-white transition-colors">
                    <HomeIcon className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-base">Residential</CardTitle>
                  <CardDescription className="text-xs">Apartments, Independent Houses, and Luxury Villas.</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Link href="/explore?category=residential" className="text-xs font-bold text-[#0F2D4A] group-hover:text-[#10B981] flex items-center gap-1">
                    Explore Residential <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </CardContent>
              </Card>

              <Card className="hover:border-[#10B981] transition-all group hover:-translate-y-1">
                <CardHeader>
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0F2D4A] flex items-center justify-center mb-3 group-hover:bg-[#0F2D4A] group-hover:text-white transition-colors">
                    <Briefcase className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-base">Commercial</CardTitle>
                  <CardDescription className="text-xs">Offices, Retail Outlets, and Tech Park Suites.</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Link href="/explore?category=commercial" className="text-xs font-bold text-[#0F2D4A] group-hover:text-[#10B981] flex items-center gap-1">
                    Explore Commercial <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </CardContent>
              </Card>

              <Card className="hover:border-[#10B981] transition-all group hover:-translate-y-1">
                <CardHeader>
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3 group-hover:bg-amber-700 group-hover:text-white transition-colors">
                    <TreePine className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-base">Land & Plots</CardTitle>
                  <CardDescription className="text-xs">Gated Layout Plots, Commercial Plots, and Acreage.</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Link href="/explore?category=land" className="text-xs font-bold text-[#0F2D4A] group-hover:text-[#10B981] flex items-center gap-1">
                    Explore Land <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </CardContent>
              </Card>

              <Card className="hover:border-[#10B981] transition-all group hover:-translate-y-1">
                <CardHeader>
                  <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center mb-3 group-hover:bg-purple-700 group-hover:text-white transition-colors">
                    <Warehouse className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-base">Warehouses</CardTitle>
                  <CardDescription className="text-xs">Industrial Storage, Fulfillment Hubs, and Logistics Yards.</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Link href="/explore?category=commercial&sub_category=Warehouse" className="text-xs font-bold text-[#0F2D4A] group-hover:text-[#10B981] flex items-center gap-1">
                    Explore Warehouses <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* FEATURED PROPERTIES PREVIEW (LIVE DATABASE ONLY) */}
        <section className="py-16 bg-white border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
                <div>
                  <Badge variant="mint" className="mb-2">Live Properties</Badge>
                  <h2 className="text-3xl font-extrabold text-[#0F2D4A]">Latest Published Property Listings</h2>
                  <p className="text-sm text-gray-600 mt-1">
                    Genuine listings published by verified property owners with specifications and photos.
                  </p>
                </div>
                <Link
                  href="/explore"
                  className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold gap-1.5' })}
                >
                  View All Listings <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </ScrollReveal>

            <FeaturedListingsSection />
          </div>
        </section>

        {/* THREE ROLES CAPABILITY SECTION */}
        <section className="py-16 bg-[#FAFCFB] border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <Badge variant="primary">Platform Ecosystem</Badge>
              <h2 className="text-3xl font-extrabold text-[#0F2D4A]">Purpose-Built Workspaces for Every Role</h2>
              <p className="text-sm text-gray-600">
                Tailored workflows engineered with role-based security and granular database permissions.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto mt-12">
              
              {/* Customer Role */}
              <div className="bg-white p-7 rounded-3xl border border-gray-200/80 shadow-xs space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center">
                    <UserCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[#0F2D4A]">Property Seekers</h3>
                    <p className="text-xs text-gray-500 mt-0.5">Find optimal properties matching personal lifestyle and financial constraints.</p>
                  </div>
                  <ul className="space-y-2.5 text-xs text-gray-600 font-medium">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" /> Submit customizable requirement profiles
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" /> Receive ranked MCDM recommendation scores
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" /> Compare up to 4 properties side-by-side
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" /> Book conflict-free visits & submit offers
                    </li>
                  </ul>
                </div>
                <Link
                  href="/login?portal=customer"
                  className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'mt-2 w-full font-bold' })}
                >
                  Customer Portal Sign In
                </Link>
              </div>

              {/* Owner Role */}
              <div className="bg-white p-7 rounded-3xl border border-gray-200/80 shadow-xs space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0F2D4A] flex items-center justify-center">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[#0F2D4A]">Property Owners</h3>
                    <p className="text-xs text-gray-500 mt-0.5">Manage real estate assets, monitor views, and connect with serious seekers.</p>
                  </div>
                  <ul className="space-y-2.5 text-xs text-gray-600 font-medium">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" /> Multi-attribute listing creation (Sale, Rent, Lease)
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" /> Reverse requirement matching with seeker profiles
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" /> Real-time view analytics and conversion metrics
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" /> Manage visit calendars, offers & negotiations
                    </li>
                  </ul>
                </div>
                <Link
                  href="/login?portal=owner"
                  className={buttonVariants({ variant: 'primary', size: 'sm', className: 'mt-2 w-full font-bold' })}
                >
                  Property Owner Sign In
                </Link>
              </div>

            </div>
          </div>
        </section>

        {/* FREQUENTLY ASKED QUESTIONS */}
        <section className="py-16 bg-[#FAFCFB]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center space-y-2">
              <Badge variant="mint">FAQ</Badge>
              <h2 className="text-3xl font-extrabold text-[#0F2D4A]">Frequently Asked Questions</h2>
              <p className="text-xs sm:text-sm text-gray-500">Essential details regarding PropNexa algorithms, recommendations, and platform governance.</p>
            </div>

            <div className="space-y-4">
              <Card className="border border-gray-100 shadow-xs">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2 text-[#0F2D4A]">
                    <HelpCircle className="w-4 h-4 text-[#10B981]" />
                    How does the Weighted Sum Model (WSM) calculate recommendation scores?
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs sm:text-sm text-gray-600 leading-relaxed pt-0">
                  PropNexa evaluates each property against user requirements across 5 criteria with configurable weights: Location (30%), Budget (30%), Property Type (15%), Bedrooms (15%), and Amenities (10%). Each criterion is scored on a 0–100 scale using continuous mathematical utility functions, and the final percentage is the normalized weighted sum. Properties violating mandatory invariants (e.g. transaction type mismatch) are excluded from exact recommendations.
                </CardContent>
              </Card>

              <Card className="border border-gray-100 shadow-xs">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2 text-[#0F2D4A]">
                    <HelpCircle className="w-4 h-4 text-[#10B981]" />
                    What is Reverse Requirement Matching?
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs sm:text-sm text-gray-600 leading-relaxed pt-0">
                  While conventional platforms only allow customers to search for listings, PropNexa allows property owners to view matching customer requirement profiles. The engine evaluates the owner's property against all active customer requirements using the same MCDM utility functions, enabling owners to initiate communication with qualified seekers.
                </CardContent>
              </Card>

              <Card className="border border-gray-100 shadow-xs">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2 text-[#0F2D4A]">
                    <HelpCircle className="w-4 h-4 text-[#10B981]" />
                    Does PropNexa guarantee legal title or substitute for government land registry checks?
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs sm:text-sm text-gray-600 leading-relaxed pt-0">
                  No. PropNexa is an intelligent recommendation and requirement matching platform. Listing information and evidence documents (e.g. Patta, EC, deeds) are submitted directly by property owners. PropNexa does not guarantee title authenticity, ownership validity, or substitute for formal legal opinion or official government land registry searches.
                </CardContent>
              </Card>

              <Card className="border border-gray-100 shadow-xs">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2 text-[#0F2D4A]">
                    <HelpCircle className="w-4 h-4 text-[#10B981]" />
                    How are overlapping visit bookings prevented?
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs sm:text-sm text-gray-600 leading-relaxed pt-0">
                  Visit scheduling utilizes the Interval Overlap Detection Algorithm: an overlap occurs if (StartA &lt; EndB AND StartB &lt; EndA). PropNexa enforces this condition not only in the frontend UI, but critically at the PostgreSQL database level using triggers and concurrency checks to prevent race conditions when two users attempt to book simultaneous slots.
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* BOTTOM CALL TO ACTION BANNER */}
        <section className="py-16 bg-[#0F2D4A] text-white relative overflow-hidden">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 relative z-10">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Ready to Experience Algorithm-Driven Property Discovery?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
              Register as a property seeker or owner to leverage Multi-Criteria Decision-Making, reverse matching, and conflict-free visit scheduling.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4 pt-2">
              <Link
                href="/register"
                className={buttonVariants({ variant: 'secondary', size: 'lg', className: 'w-full sm:w-auto font-bold shadow-md' })}
              >
                Create Your Account
              </Link>
              <Link
                href="/how-it-works"
                className={buttonVariants({
                  variant: 'outline',
                  size: 'lg',
                  className: 'w-full sm:w-auto font-bold text-white border-white/30 bg-white/10 hover:bg-white/20',
                })}
              >
                Explore Algorithm Explainer
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
