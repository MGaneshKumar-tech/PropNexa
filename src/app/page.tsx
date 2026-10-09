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
  Check
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { PropertyCard, PropertyItem } from '@/components/ui/PropertyCard'

export const metadata: Metadata = {
  title: 'PropNexa — Smart Property Management, Verified Listings & ML Tenant Screening',
  description: 'Smart Property Management. Verified Listings. Technology-Driven Decisions. Platform for property owners, NRIs, tenants, and buyers.',
}

const FEATURED_PROPERTIES: PropertyItem[] = [
  {
    id: 'prop-1',
    title: 'Modern 3BHK Apartment with Sea View',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 45000,
    area_sqft: 1850,
    bedrooms: 3,
    bathrooms: 3,
    city: 'Chennai',
    verification_stage: 'Approved & Listed',
    image_url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'prop-2',
    title: 'Prime Commercial Office Space in Tech Hub',
    category: 'commercial',
    sub_category: 'Office',
    listing_type: 'lease',
    price: 120000,
    area_sqft: 3400,
    bedrooms: 0,
    bathrooms: 2,
    city: 'Bangalore',
    verification_stage: 'Approved & Listed',
    image_url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'prop-3',
    title: 'Gated Villa Plot with Clear Patta Title',
    category: 'land',
    sub_category: 'Plot',
    listing_type: 'sale',
    price: 6500000,
    area_sqft: 2400,
    bedrooms: 0,
    bathrooms: 0,
    city: 'Coimbatore',
    verification_stage: 'Approved & Listed',
    image_url: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80',
  },
]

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

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#0F2D4A] tracking-tight leading-[1.12]">
                  Smart Property Management.<br />
                  <span className="text-[#10B981]">Verified Listings.</span><br />
                  Technology-Driven Decisions.
                </h1>

                <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal">
                  PropNexa connects property owners, NRIs, tenants, and buyers through evidence-backed Patta & deed validation, consented ML tenant screening, and transparent digital management.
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
                          placeholder="Chennai, Bangalore..."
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
                        <option value="warehouse">Warehouse</option>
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

                  <Button type="submit" variant="secondary" size="lg" className="w-full font-bold shadow-md gap-2">
                    <Search className="w-5 h-5" />
                    Explore Verified Listings
                  </Button>
                </form>

                {/* Highlights */}
                <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs text-gray-600 font-semibold">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                    <span>Evidence-Backed Verification</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#10B981]" />
                    <span>Consented Screening</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-4 h-4 text-[#10B981]" />
                    <span>Encrypted Vault</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Visual Verification Interactive Preview */}
              <div className="lg:col-span-5 relative">
                <div className="relative mx-auto max-w-md lg:max-w-none">
                  <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-[#10B981] to-[#0F2D4A] opacity-15 blur-xl" />
                  
                  <div className="relative bg-white rounded-3xl p-6 shadow-2xl border border-gray-100 space-y-6">
                    <div className="flex items-center justify-between">
                      <Badge variant="mint" className="gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                        Verified Platform Property
                      </Badge>
                      <span className="text-[11px] text-gray-400 font-mono font-bold">PN-2026-889</span>
                    </div>

                    <div className="relative h-52 rounded-2xl overflow-hidden bg-slate-100">
                      <img 
                        src="https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80" 
                        alt="Featured Luxury Property"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent z-10" />
                      <div className="absolute top-3 right-3 z-20 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-xs font-extrabold text-[#0F2D4A]">
                        ₹ 45,000 / mo
                      </div>
                      <div className="absolute bottom-3 left-3 z-20 text-white">
                        <p className="text-base font-extrabold">Executive 3BHK Sea-Facing Apartment</p>
                        <p className="text-xs text-slate-200 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-[#10B981]" /> Adyar, Chennai
                        </p>
                      </div>
                    </div>

                    {/* Verification Checklist */}
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2.5 text-xs">
                      <div className="font-bold text-[#0F2D4A] flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <FileCheck className="w-4 h-4 text-[#10B981]" />
                          Title & Document Verification
                        </span>
                        <span className="text-[#10B981] font-extrabold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          100% Evidence Checked
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-gray-600 font-medium pt-1">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" /> Patta Certificate
                        </div>
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" /> Encumbrance (EC)
                        </div>
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" /> Registered Sale Deed
                        </div>
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" /> Tax Receipts
                        </div>
                      </div>
                    </div>

                    {/* ML Estimate Box */}
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-100">
                      <span className="text-gray-500 font-medium">ML Decision Support Rent Range:</span>
                      <span className="font-extrabold text-[#0F2D4A] bg-emerald-50 text-[#10B981] px-2.5 py-1 rounded-lg">
                        ₹ 42,000 – ₹ 47,500 / mo
                      </span>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* PROBLEM vs PROPNEXA SOLUTION */}
        <section className="py-16 bg-white border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <Badge variant="primary">The PropTech Revolution</Badge>
              <h2 className="text-3xl font-extrabold text-[#0F2D4A]">Why PropNexa is Different</h2>
              <p className="text-sm text-gray-600">
                Traditional property listing sites suffer from duplicate ads, unverified ownership claims, and stressful manual tenant checks. PropNexa solves this through technology.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
              {/* Old Traditional Approach */}
              <div className="bg-red-50/50 p-6 sm:p-8 rounded-3xl border border-red-100 space-y-4">
                <div className="flex items-center gap-2 text-red-700 font-bold text-lg">
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600">✕</div>
                  <span>Traditional Property Platforms</span>
                </div>
                <ul className="space-y-3 text-xs sm:text-sm text-gray-700">
                  <li className="flex items-start gap-2.5">
                    <span className="text-red-500 font-bold mt-0.5">•</span>
                    <span>Phantom listings & unauthorized agent brokers uploading duplicate photos.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="text-red-500 font-bold mt-0.5">•</span>
                    <span>No ownership document checks — buyers & tenants risk title disputes.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="text-red-500 font-bold mt-0.5">•</span>
                    <span>Intrusive manual tenant screening with subjective bias and security risks.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="text-red-500 font-bold mt-0.5">•</span>
                    <span>Difficult for NRIs and out-of-station owners to monitor properties remotely.</span>
                  </li>
                </ul>
              </div>

              {/* PropNexa Solution */}
              <div className="bg-emerald-50/60 p-6 sm:p-8 rounded-3xl border border-emerald-100 space-y-4">
                <div className="flex items-center gap-2 text-[#0F2D4A] font-bold text-lg">
                  <div className="w-8 h-8 rounded-full bg-[#10B981] text-white flex items-center justify-center font-extrabold">✓</div>
                  <span>The PropNexa Standard</span>
                </div>
                <ul className="space-y-3 text-xs sm:text-sm text-gray-700">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span><strong>5-Tier Verification Pipeline:</strong> Patta, EC, and Sale Deed evidence checks.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span><strong>Consent-Based ML Screening:</strong> Objective income & stability scoring without bias.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span><strong>NRI Owner Command Center:</strong> Multi-property dashboards with automated rent insights.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span><strong>Encrypted Vault:</strong> Private documents protected by Row-Level Security permissions.</span>
                  </li>
                </ul>
              </div>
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
                Tailored discovery, verification workflows, and agreement structures across every major property sector.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-12">
              <Card className="hover:border-[#10B981] transition-all group hover:-translate-y-1">
                <CardHeader>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mb-3 group-hover:bg-[#10B981] group-hover:text-white transition-colors">
                    <HomeIcon className="w-6 h-6" />
                  </div>
                  <CardTitle className="text-base">Residential</CardTitle>
                  <CardDescription className="text-xs">Apartments, Independent Houses, and Villas.</CardDescription>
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
                  <CardDescription className="text-xs">Offices, Retail Outlets, & Tech Parks.</CardDescription>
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
                  <CardDescription className="text-xs">Gated Layout Plots & Agricultural Sites.</CardDescription>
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
                  <CardDescription className="text-xs">Industrial Storage & Logistics Facilities.</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Link href="/explore?category=warehouse" className="text-xs font-bold text-[#0F2D4A] group-hover:text-[#10B981] flex items-center gap-1">
                    Explore Warehouses <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* FEATURED PROPERTIES PREVIEW */}
        <section className="py-16 bg-white border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
              <div>
                <Badge variant="mint" className="mb-2">Verified Selection</Badge>
                <h2 className="text-3xl font-extrabold text-[#0F2D4A]">Featured Verified Listings</h2>
                <p className="text-sm text-gray-600 mt-1">
                  Discover top-tier properties with verified Patta & deed evidence.
                </p>
              </div>
              <Link href="/explore">
                <Button variant="outline" size="sm" className="font-bold gap-1.5">
                  View All Listings <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {FEATURED_PROPERTIES.map((prop) => (
                <PropertyCard key={prop.id} property={prop} />
              ))}
            </div>
          </div>
        </section>

        {/* VERIFICATION PIPELINE EXPLAINER (NAVY DARK THEME) */}
        <section className="py-20 bg-[#0F2D4A] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <Badge variant="emerald" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30">
                5-Tier Safeguard Architecture
              </Badge>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
                How PropNexa Property Verification Works
              </h2>
              <p className="text-sm text-slate-300">
                Every listing undergoes a 5-step administrative pipeline before receiving the official Verified Badge.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mt-14 text-center">
              <div className="bg-slate-800/90 p-5 rounded-2xl border border-slate-700/80 space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#10B981] text-[#0F2D4A] font-extrabold mx-auto flex items-center justify-center text-sm shadow-md">
                  1
                </div>
                <h4 className="text-sm font-bold text-white">Identity Checked</h4>
                <p className="text-xs text-slate-300">Owner profile and contact credentials verified via secure auth.</p>
              </div>

              <div className="bg-slate-800/90 p-5 rounded-2xl border border-slate-700/80 space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#10B981] text-[#0F2D4A] font-extrabold mx-auto flex items-center justify-center text-sm shadow-md">
                  2
                </div>
                <h4 className="text-sm font-bold text-white">Document Evidence</h4>
                <p className="text-xs text-slate-300">Owner uploads Patta, EC, Sale Deed, or Tax Receipt to private storage.</p>
              </div>

              <div className="bg-slate-800/90 p-5 rounded-2xl border border-slate-700/80 space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#10B981] text-[#0F2D4A] font-extrabold mx-auto flex items-center justify-center text-sm shadow-md">
                  3
                </div>
                <h4 className="text-sm font-bold text-white">OCR & Cross-Check</h4>
                <p className="text-xs text-slate-300">Automated text extraction & cross-document consistency checks.</p>
              </div>

              <div className="bg-slate-800/90 p-5 rounded-2xl border border-slate-700/80 space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#10B981] text-[#0F2D4A] font-extrabold mx-auto flex items-center justify-center text-sm shadow-md">
                  4
                </div>
                <h4 className="text-sm font-bold text-white">Admin Review</h4>
                <p className="text-xs text-slate-300">Admin queue reviews duplicate scores and physical property details.</p>
              </div>

              <div className="bg-slate-800/90 p-5 rounded-2xl border border-slate-700/80 space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#10B981] text-[#0F2D4A] font-extrabold mx-auto flex items-center justify-center text-sm shadow-md">
                  5
                </div>
                <h4 className="text-sm font-bold text-white">Approved Listing</h4>
                <p className="text-xs text-slate-300">Property receives Verified Badge and goes live on search portal.</p>
              </div>
            </div>

            <div className="mt-10 text-center">
              <Link href="/verification-process">
                <Button variant="secondary" size="md" className="font-bold gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  Read Full Verification Guidelines
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* OWNER & TENANT BENEFITS */}
        <section className="py-16 bg-white border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
              
              {/* Owners & NRIs */}
              <div className="bg-slate-50 p-8 rounded-3xl border border-slate-200/80 space-y-5">
                <Badge variant="primary">For Property Owners & NRIs</Badge>
                <h3 className="text-2xl font-bold text-[#0F2D4A]">Effortless Remote Management</h3>
                <ul className="space-y-3.5 text-xs sm:text-sm text-gray-700 font-medium">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-gray-900 block">Manage listings from anywhere in the world</span>
                      Ideal for NRIs and owners managing multiple residential/commercial units.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-gray-900 block">ML Tenant Suitability Assessment</span>
                      Objective affordability evaluation based on consented financial metrics.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-gray-900 block">Encrypted Property Vault</span>
                      Keep deed documents and Patta records safe with role-restricted access controls.
                    </div>
                  </li>
                </ul>
                <Link href="/owner" className="inline-block pt-2">
                  <Button variant="primary" size="md" className="font-bold">
                    Access Owner Workspace
                  </Button>
                </Link>
              </div>

              {/* Tenants & Buyers */}
              <div className="bg-emerald-50/50 p-8 rounded-3xl border border-emerald-100 space-y-5">
                <Badge variant="emerald">For Tenants & Buyers</Badge>
                <h3 className="text-2xl font-bold text-[#0F2D4A]">Transparent & Fraud-Free Discoveries</h3>
                <ul className="space-y-3.5 text-xs sm:text-sm text-gray-700 font-medium">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-gray-900 block">100% Verified Ownership Listings</span>
                      Avoid real-estate scams, advance deposit fraud, and phantom listings.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-gray-900 block">Dedicated Rent, Lease & Sale Portals</span>
                      Tailored application workflows with transparent terms for each deal type.
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-gray-900 block">Side-by-Side Property Comparison</span>
                      Compare up to 3 properties at once across price, sqft, and verification metrics.
                    </div>
                  </li>
                </ul>
                <Link href="/customer" className="inline-block pt-2">
                  <Button variant="secondary" size="md" className="font-bold">
                    Access Customer Portal
                  </Button>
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
              <p className="text-xs sm:text-sm text-gray-500">Essential details regarding PropNexa verification and decision support.</p>
            </div>

            <div className="space-y-4">
              <Card className="border border-gray-100 shadow-xs">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2 text-[#0F2D4A]">
                    <HelpCircle className="w-4 h-4 text-[#10B981]" />
                    Does PropNexa guarantee legal title or government registry ownership?
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs sm:text-sm text-gray-600 leading-relaxed pt-0">
                  No. PropNexa performs automated OCR text extractions and administrative evidence reviews of submitted Patta, EC, and deeds. It acts as a decision-support and anti-fraud system, but does not substitute for official government registry checks or formal legal title opinions.
                </CardContent>
              </Card>

              <Card className="border border-gray-100 shadow-xs">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2 text-[#0F2D4A]">
                    <HelpCircle className="w-4 h-4 text-[#10B981]" />
                    How does Machine Learning tenant screening operate responsibly?
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs sm:text-sm text-gray-600 leading-relaxed pt-0">
                  The ML system analyzes lawful, consented applicant signals such as declared income, rent-to-income ratio, and requested lease duration. It strictly excludes non-financial protected traits and serves purely as an advisory decision-support signal for property managers.
                </CardContent>
              </Card>

              <Card className="border border-gray-100 shadow-xs">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2 text-[#0F2D4A]">
                    <HelpCircle className="w-4 h-4 text-[#10B981]" />
                    How are property documents secured?
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs sm:text-sm text-gray-600 leading-relaxed pt-0">
                  All uploaded ownership deeds, Patta certificates, and identity evidence are stored in encrypted private storage buckets protected by Row Level Security (RLS) policies. Only authorized owners and platform moderators can access signed URLs.
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* BOTTOM CALL TO ACTION BANNER */}
        <section className="py-16 bg-[#0F2D4A] text-white relative overflow-hidden">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 relative z-10">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Ready to Experience Next-Generation Property Management?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
              Join thousands of owners, tenants, and buyers managing real-estate assets with verified confidence.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4 pt-2">
              <Link href="/register">
                <Button variant="secondary" size="lg" className="w-full sm:w-auto font-bold shadow-md">
                  Create Your Account
                </Button>
              </Link>
              <Link href="/explore">
                <Button variant="outline" size="lg" className="w-full sm:w-auto font-bold text-white border-white/30 bg-white/10 hover:bg-white/20">
                  Explore Verified Listings
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
