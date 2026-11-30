import React from 'react'
import Link from 'next/link'
import { ShieldCheck, Mail, Phone, MapPin } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'

export function Footer() {
  return (
    <footer className="bg-[#0F2D4A] text-white pt-16 pb-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-800/80">
          
          {/* Brand Info & White Logo */}
          <div className="lg:col-span-2 space-y-5">
            <Link href="/" className="inline-block">
              <Logo variant="white" size="lg" showTagline={true} />
            </Link>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-sm">
              PropNexa (Property + Next-Generation Technology) is an intelligent real-estate recommendation platform powered by multi-criteria decision-making (MCDM), title evidence moderation, and transparent transaction workflows.
            </p>
            <div className="flex items-center gap-2 text-xs text-[#10B981] font-semibold bg-emerald-950/70 border border-emerald-800/50 px-3.5 py-2 rounded-xl w-fit">
              <ShieldCheck className="w-4 h-4" />
              Verified Ownership & Anti-Fraud Protection
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#10B981]">Platform</h4>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li>
                <Link href="/explore" className="hover:text-white transition-colors">Explore Properties</Link>
              </li>
              <li>
                <Link href="/explore?wizard=open" className="hover:text-white transition-colors">Find My Ideal Property</Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-white transition-colors">How It Works</Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-white transition-colors">Help & Support</Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">Contact Us</Link>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#10B981]">Asset Categories</h4>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li>
                <Link href="/explore?category=residential" className="hover:text-white transition-colors">Residential Homes & Villas</Link>
              </li>
              <li>
                <Link href="/explore?category=commercial" className="hover:text-white transition-colors">Commercial Offices & Shops</Link>
              </li>
              <li>
                <Link href="/explore?category=land" className="hover:text-white transition-colors">Land & Plot Investments</Link>
              </li>
              <li>
                <Link href="/explore?listing_type=rent" className="hover:text-white transition-colors">Rental Properties</Link>
              </li>
              <li>
                <Link href="/explore?listing_type=lease" className="hover:text-white transition-colors">Commercial Leases</Link>
              </li>
            </ul>
          </div>

          {/* Legal & Academic Info */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#10B981]">Legal & Project</h4>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition-colors">About PropNexa Platform</Link>
              </li>
              <li className="pt-2 text-[11px] text-slate-400">
                Next-Generation Property Technology & Verification Platform
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Copyright & Tech Stack */}
        <div className="pt-8 flex flex-col md:flex-row items-center justify-between text-xs text-slate-400 gap-4">
          <p>© {new Date().getFullYear()} PropNexa Real-Estate Technology Platform. All rights reserved.</p>
          <div className="flex items-center space-x-6">
            <span>India-First Platform</span>
            <span>Tamil Localization Ready</span>
            <span className="text-[#10B981] font-semibold">Engineered with Next.js & Supabase</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
