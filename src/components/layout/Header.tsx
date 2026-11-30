'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { 
  Menu, 
  X, 
  ShieldCheck, 
  Sparkles, 
  Building2, 
  UserCheck, 
  Briefcase, 
  Settings,
  ChevronDown,
  LogOut
} from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { Button } from '@/components/ui/Button'
import { createClient } from '@/lib/supabase/client'

export function Header() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isRoleMenuOpen, setIsRoleMenuOpen] = useState(false)
  const [user, setUser] = useState<{ email?: string; id?: string } | null>(null)
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    try {
      const supabase = createClient()
      supabase.auth
        .getUser()
        .then(({ data }) => {
          setUser(data?.user ?? null)
        })
        .catch(() => {
          setUser(null)
        })

      const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user ?? null)
      })

      return () => {
        authListener?.subscription?.unsubscribe()
      }
    } catch {
      const t = setTimeout(() => setUser(null), 0)
      return () => clearTimeout(t)
    }
  }, [])

  const handleSignOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    setUser(null)
    router.push('/')
    router.refresh()
  }

  const isActive = (path: string) => {
    if (path === '/' && pathname === '/') return true
    if (path !== '/' && pathname.startsWith(path)) return true
    return false
  }

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-100/90 shadow-xs transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          
          {/* Official Brand Logo */}
          <Link 
            href="/" 
            className="focus:outline-none focus:ring-2 focus:ring-[#10B981] rounded-xl p-1 transition-transform hover:scale-[1.01]"
          >
            <Logo size="md" showTagline={true} />
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center space-x-6 text-sm font-semibold text-gray-700">
            <Link
              href="/explore"
              className={`flex items-center gap-1.5 transition-colors ${
                isActive('/explore') && !pathname.includes('wizard') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'
              }`}
            >
              <Building2 className={`w-4 h-4 ${isActive('/explore') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`} />
              Explore Properties
            </Link>

            <Link
              href="/explore?wizard=open"
              className="flex items-center gap-1.5 text-[#0F2D4A] hover:text-[#10B981] transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#10B981]" />
              Find My Ideal Property
            </Link>

            <Link 
              href="/how-it-works" 
              className={`transition-colors ${isActive('/how-it-works') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'}`}
            >
              How It Works
            </Link>

            <Link 
              href="/about" 
              className={`transition-colors ${isActive('/about') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'}`}
            >
              About
            </Link>

            <Link 
              href="/help" 
              className={`transition-colors ${isActive('/help') || isActive('/faq') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'}`}
            >
              Help & Support
            </Link>

            <Link 
              href="/contact" 
              className={`transition-colors ${isActive('/contact') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'}`}
            >
              Contact Us
            </Link>
          </nav>

          {/* Desktop Auth & Workspace Action Shortcuts */}
          <div className="hidden md:flex items-center gap-3">
            {/* Quick Demo Workspace Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsRoleMenuOpen(!isRoleMenuOpen)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2D4A] bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition-colors"
                aria-expanded={isRoleMenuOpen}
                aria-label="Demo Role Workspaces"
              >
                <Briefcase className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Dashboards</span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
              </button>

              {isRoleMenuOpen && (
                <div 
                  className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                  onMouseLeave={() => setIsRoleMenuOpen(false)}
                >
                  <div className="px-3 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 mb-1">
                    Demo Workspaces
                  </div>
                  <Link
                    href="/customer"
                    onClick={() => setIsRoleMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-[#10B981]"
                  >
                    <UserCheck className="w-4 h-4 text-[#10B981]" />
                    Customer Hub
                  </Link>
                  <Link
                    href="/owner"
                    onClick={() => setIsRoleMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-[#10B981]"
                  >
                    <Building2 className="w-4 h-4 text-[#0F2D4A]" />
                    Owner Portal
                  </Link>
                  <Link
                    href="/admin"
                    onClick={() => setIsRoleMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-[#10B981]"
                  >
                    <ShieldCheck className="w-4 h-4 text-purple-600" />
                    Admin Moderation
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setIsRoleMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-[#10B981] border-t border-gray-100 mt-1 pt-2"
                  >
                    <Settings className="w-4 h-4 text-gray-500" />
                    Account Settings
                  </Link>
                </div>
              )}
            </div>

            {user ? (
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                className="font-bold gap-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </Button>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="outline" size="sm" className="font-bold">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="secondary" size="sm" className="font-bold gap-1.5 shadow-xs">
                    <Sparkles className="w-4 h-4" />
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle Button */}
          <div className="md:hidden">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2.5 rounded-xl text-gray-700 bg-gray-50 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
              aria-label="Toggle Navigation Menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-gray-200 px-6 pt-3 pb-8 space-y-4 animate-in slide-in-from-top duration-200">
          <Link
            href="/explore"
            onClick={() => setIsMobileMenuOpen(false)}
            className={`block py-2 text-base font-bold ${isActive('/explore') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}
          >
            Explore Properties
          </Link>
          <Link
            href="/explore?wizard=open"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block py-2 text-base font-bold text-[#10B981]"
          >
            Find My Ideal Property
          </Link>
          <Link
            href="/how-it-works"
            onClick={() => setIsMobileMenuOpen(false)}
            className={`block py-2 text-base font-bold ${isActive('/how-it-works') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}
          >
            How It Works
          </Link>
          <Link
            href="/about"
            onClick={() => setIsMobileMenuOpen(false)}
            className={`block py-2 text-base font-bold ${isActive('/about') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}
          >
            About PropNexa
          </Link>
          <Link
            href="/help"
            onClick={() => setIsMobileMenuOpen(false)}
            className={`block py-2 text-base font-bold ${isActive('/help') || isActive('/faq') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}
          >
            Help & Support
          </Link>
          <Link
            href="/contact"
            onClick={() => setIsMobileMenuOpen(false)}
            className={`block py-2 text-base font-bold ${isActive('/contact') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}
          >
            Contact Us
          </Link>

          {/* Quick Workspaces in Mobile Drawer */}
          <div className="pt-3 border-t border-gray-100 space-y-2">
            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
              Quick Dashboards
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <Link
                href="/customer"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2.5 rounded-xl bg-slate-50 text-[#0F2D4A] hover:bg-emerald-50 hover:text-[#10B981] text-center"
              >
                Customer Hub
              </Link>
              <Link
                href="/owner"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2.5 rounded-xl bg-slate-50 text-[#0F2D4A] hover:bg-emerald-50 hover:text-[#10B981] text-center"
              >
                Owner Portal
              </Link>
              <Link
                href="/admin"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2.5 rounded-xl bg-slate-50 text-[#0F2D4A] hover:bg-emerald-50 hover:text-[#10B981] text-center"
              >
                Admin Console
              </Link>
              <Link
                href="/settings"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2.5 rounded-xl bg-slate-50 text-[#0F2D4A] hover:bg-emerald-50 hover:text-[#10B981] text-center"
              >
                Settings
              </Link>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex flex-col gap-3">
            {user ? (
              <Button
                variant="outline"
                onClick={() => {
                  setIsMobileMenuOpen(false)
                  handleSignOut()
                }}
                className="w-full font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
              >
                Sign Out
              </Button>
            ) : (
              <>
                <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full font-bold">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register" onClick={() => setIsMobileMenuOpen(false)}>
                  <Button variant="secondary" className="w-full font-bold">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
