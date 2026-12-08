'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Menu,
  X,
  ShieldCheck,
  Sparkles,
  Building2,
  UserCheck,
  Settings,
  LogOut,
  Bell,
  CheckCheck,
  LayoutDashboard,
  Heart,
  CalendarCheck,
  MessageSquare,
  Plus,
  DollarSign,
} from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { Button, buttonVariants } from '@/components/ui/Button'
import { usePortalSession } from '@/components/providers/PortalSessionProvider'
import { createClient } from '@/lib/supabase/client'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'

interface NotificationItem {
  id: string
  title: string
  message: string
  link?: string | null
  is_read: boolean
  type?: string
  created_at: string
}

let cachedNotifState: { userId: string; items: NotificationItem[]; unread: number; ts: number } | null = null

export function Header() {
  const portalSession = usePortalSession()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isNotifOpen, setIsNotifOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [user, setUser] = useState<{ email?: string; id?: string } | null>(
    portalSession ? { id: portalSession.userId, email: portalSession.email } : null
  )
  const [userRole, setUserRole] = useState<'customer' | 'owner' | 'admin' | null>(
    portalSession?.role ?? null
  )
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    portalSession && cachedNotifState?.userId === portalSession.userId ? cachedNotifState.items : []
  )
  const [unreadCount, setUnreadCount] = useState(
    portalSession && cachedNotifState?.userId === portalSession.userId ? cachedNotifState.unread : 0
  )
  const pathname = usePathname()
  const router = useRouter()

  const loadNotifications = useCallback(async (uid?: string, force = false) => {
    if (
      !force &&
      uid &&
      cachedNotifState &&
      cachedNotifState.userId === uid &&
      Date.now() - cachedNotifState.ts < 30000
    ) {
      setNotifications(cachedNotifState.items)
      setUnreadCount(cachedNotifState.unread)
      return
    }
    try {
      const res = await fetch('/api/notifications')
      if (res.ok) {
        const data = await res.json()
        const items = data.notifications || []
        const unread = data.unread_count || 0
        setNotifications(items)
        setUnreadCount(unread)
        if (uid) {
          cachedNotifState = { userId: uid, items, unread, ts: Date.now() }
        }
      }
    } catch {
      // Non-blocking
    }
  }, [])

  // Close menus automatically upon navigation
  useEffect(() => {
    setIsMobileMenuOpen(false)
    setIsNotifOpen(false)
  }, [pathname])

  useEffect(() => {
    let active = true
    let lastSyncedUserId: string | null = portalSession?.userId ?? null
    if (portalSession?.userId) {
      loadNotifications(portalSession.userId)
    }

    const supabase = createClient()

    const syncUser = async (authUser: { id: string; email?: string } | null) => {
      if (!active) return
      setUser(authUser)
      if (!authUser) {
        lastSyncedUserId = null
        cachedNotifState = null
        setUserRole(null)
        setNotifications([])
        setUnreadCount(0)
        return
      }
      if (lastSyncedUserId === authUser.id) return
      lastSyncedUserId = authUser.id

      try {
        const profile = await fetchOwnProfile(supabase, authUser.id)
        if (active) {
          setUserRole(profile?.role || 'customer')
        }
      } catch {
        if (active) setUserRole('customer')
      }
      loadNotifications(authUser.id)
    }

    // Rely on Supabase SSR cookie session + auth events without firing redundant concurrent getUser() lock calls
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        lastSyncedUserId = null
        syncUser(null)
      } else {
        syncUser(session.user)
      }
    })

    return () => {
      active = false
      authListener?.subscription?.unsubscribe()
    }
  }, [loadNotifications, portalSession?.userId])

  const handleSignOut = async () => {
    if (isSigningOut) return
    setIsSigningOut(true)
    try {
      const supabase = createClient()
      await Promise.allSettled([
        fetch('/api/auth/logout', { method: 'POST' }),
        supabase.auth.signOut({ scope: 'local' }),
      ])
      cachedNotifState = null
      setUser(null)
      setUserRole(null)
      setNotifications([])
      setUnreadCount(0)
      router.replace('/login')
    } finally {
      setIsSigningOut(false)
    }
  }

  const handleMarkRead = async (id?: string) => {
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : { mark_all_read: true }),
      })
      if (res.ok) {
        if (id) {
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
          )
          setUnreadCount((prev) => Math.max(0, prev - 1))
        } else {
          setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
          setUnreadCount(0)
        }
      }
    } catch {
      // Non-blocking
    }
  }

  const isActive = (path: string) => {
    if (path === '/' && pathname === '/') return true
    if (path !== '/' && pathname.startsWith(path)) return true
    return false
  }

  const dashboardHref =
    userRole === 'admin' ? '/admin' : userRole === 'owner' ? '/owner' : '/customer'

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-100/90 shadow-xs transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Brand Logo */}
          <Link
            href={user ? dashboardHref : '/'}
            prefetch={false}
            className="focus:outline-none focus:ring-2 focus:ring-[#10B981] rounded-xl p-1 transition-transform hover:scale-[1.01]"
          >
            <Logo size="md" showTagline={true} />
          </Link>

          {/* Role-Separated Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-4 xl:space-x-5 text-xs xl:text-sm font-semibold text-gray-700 whitespace-nowrap">
            {user && userRole === 'owner' ? (
              <>
                <Link
                  href="/owner"
                  prefetch={false}
                  className={`flex items-center gap-1.5 transition-colors ${
                    pathname === '/owner' ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-[#10B981]" />
                  Owner Dashboard
                </Link>
                <Link
                  href="/owner?tab=listings"
                  prefetch={false}
                  className="flex items-center gap-1.5 hover:text-[#10B981] transition-colors"
                >
                  <Building2 className="w-4 h-4 text-[#0F2D4A]" />
                  My Properties
                </Link>
                <Link
                  href="/owner/create-listing"
                  prefetch={false}
                  className={`flex items-center gap-1.5 transition-colors ${
                    isActive('/owner/create-listing') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'
                  }`}
                >
                  <Plus className="w-4 h-4 text-[#10B981]" />
                  Add Property
                </Link>
                <Link
                  href="/owner?tab=visits"
                  prefetch={false}
                  className="flex items-center gap-1.5 hover:text-[#10B981] transition-colors"
                >
                  <CalendarCheck className="w-4 h-4 text-[#0F2D4A]" />
                  Visit Requests
                </Link>
                <Link
                  href="/owner?tab=offers"
                  prefetch={false}
                  className="flex items-center gap-1.5 hover:text-[#10B981] transition-colors"
                >
                  <DollarSign className="w-4 h-4 text-[#0F2D4A]" />
                  Offers
                </Link>
                <Link
                  href="/owner?tab=inquiries"
                  prefetch={false}
                  className="flex items-center gap-1.5 hover:text-[#10B981] transition-colors"
                >
                  <MessageSquare className="w-4 h-4 text-[#0F2D4A]" />
                  Messages
                </Link>
              </>
            ) : user && userRole === 'customer' ? (
              <>
                <Link
                  href="/customer"
                  prefetch={false}
                  className={`flex items-center gap-1.5 transition-colors ${
                    pathname === '/customer' ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-[#10B981]" />
                  Customer Dashboard
                </Link>
                <Link
                  href="/explore"
                  className={`flex items-center gap-1.5 transition-colors ${
                    isActive('/explore') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'
                  }`}
                >
                  <Building2 className="w-4 h-4 text-[#0F2D4A]" />
                  Explore Properties
                </Link>
                <Link
                  href="/explore?mode=wizard"
                  className="flex items-center gap-1.5 text-[#0F2D4A] hover:text-[#10B981] transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#10B981]" />
                  Find My Ideal Property
                </Link>
                <Link
                  href="/customer?tab=favorites"
                  prefetch={false}
                  className="flex items-center gap-1.5 hover:text-[#10B981] transition-colors"
                >
                  <Heart className="w-4 h-4 text-[#0F2D4A]" />
                  Saved Properties
                </Link>
                <Link
                  href="/customer?tab=visits"
                  prefetch={false}
                  className="flex items-center gap-1.5 hover:text-[#10B981] transition-colors"
                >
                  <CalendarCheck className="w-4 h-4 text-[#0F2D4A]" />
                  My Visits
                </Link>
                <Link
                  href="/customer?tab=inquiries"
                  prefetch={false}
                  className="flex items-center gap-1.5 hover:text-[#10B981] transition-colors"
                >
                  <MessageSquare className="w-4 h-4 text-[#0F2D4A]" />
                  Messages
                </Link>
              </>
            ) : user && userRole === 'admin' ? (
              <>
                <Link
                  href="/admin"
                  prefetch={false}
                  className={`flex items-center gap-1.5 transition-colors ${
                    isActive('/admin') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                  Admin Console
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/explore"
                  className={`flex items-center gap-1.5 transition-colors ${
                    isActive('/explore') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'
                  }`}
                >
                  <Building2 className={`w-4 h-4 ${isActive('/explore') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`} />
                  Explore Properties
                </Link>

                <Link
                  href="/explore?mode=wizard"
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
                  Help
                </Link>

                <Link
                  href="/contact"
                  className={`transition-colors ${isActive('/contact') ? 'text-[#10B981] font-bold' : 'hover:text-[#10B981]'}`}
                >
                  Contact
                </Link>
              </>
            )}
          </nav>

          {/* Desktop Auth, Notifications & Account Controls */}
          <div className="hidden lg:flex items-center gap-2.5">
            {user ? (
              <>
                {/* Notifications Bell */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      const nextOpen = !isNotifOpen
                      setIsNotifOpen(nextOpen)
                      if (nextOpen && user?.id) loadNotifications(user.id, true)
                    }}
                    className="relative p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F2D4A] transition-colors cursor-pointer"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {isNotifOpen && (
                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50">
                      <div className="px-4 py-3 bg-[#0F2D4A] text-white flex items-center justify-between">
                        <span className="text-xs font-bold flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-[#10B981]" />
                          Notifications ({unreadCount} unread)
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => handleMarkRead()}
                            className="text-[11px] text-[#10B981] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-gray-100">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-gray-500">
                            No notifications yet. Activity alerts appear here.
                          </div>
                        ) : (
                          notifications.slice(0, 12).map((n) => (
                            <div
                              key={n.id}
                              onClick={() => {
                                if (!n.is_read) handleMarkRead(n.id)
                                setIsNotifOpen(false)
                                if (n.link) router.push(n.link)
                              }}
                              className={`p-3.5 text-xs cursor-pointer transition-colors ${
                                n.is_read ? 'bg-white hover:bg-slate-50' : 'bg-emerald-50/40 hover:bg-emerald-50'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#0F2D4A]">{n.title}</span>
                                {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />}
                              </div>
                              <p className="text-gray-600 mt-0.5 line-clamp-2">{n.message}</p>
                              <span className="text-[10px] text-gray-400 mt-1 block">
                                {new Date(n.created_at).toLocaleString()}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href="/settings"
                  prefetch={false}
                  title="My Profile"
                  className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold gap-1.5' })}
                >
                  <Settings className="w-4 h-4 text-gray-600" />
                  My Profile
                </Link>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={isSigningOut}
                  onClick={handleSignOut}
                  className="font-bold gap-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
                >
                  <LogOut className="w-4 h-4" />
                  {isSigningOut ? 'Signing out...' : 'Logout'}
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold gap-1.5' })}
                >
                  <UserCheck className="w-4 h-4 text-[#10B981]" />
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'font-bold gap-1.5 shadow-xs' })}
                >
                  <Sparkles className="w-4 h-4" />
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile Controls */}
          <div className="lg:hidden flex items-center gap-2">
            {user && (
              <Link
                href={dashboardHref}
                prefetch={false}
                className="relative p-2 rounded-xl bg-slate-100 text-[#0F2D4A]"
                aria-label="Open Dashboard"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-extrabold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </Link>
            )}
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
        <div className="lg:hidden bg-white border-b border-gray-200 px-6 pt-3 pb-8 space-y-3">
          {user && userRole === 'owner' ? (
            <>
              <Link href="/owner" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                Owner Dashboard
              </Link>
              <Link href="/owner?tab=listings" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                My Properties
              </Link>
              <Link href="/owner/create-listing" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#10B981]">
                Add Property
              </Link>
              <Link href="/owner?tab=visits" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                Visit Requests
              </Link>
              <Link href="/owner?tab=offers" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                Offers
              </Link>
              <Link href="/owner?tab=inquiries" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                Messages & Inquiries
              </Link>
            </>
          ) : user && userRole === 'customer' ? (
            <>
              <Link href="/customer" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                Customer Dashboard
              </Link>
              <Link href="/explore" onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                Explore Properties
              </Link>
              <Link href="/explore?mode=wizard" onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#10B981]">
                Find My Ideal Property
              </Link>
              <Link href="/customer?tab=favorites" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                Saved Properties
              </Link>
              <Link href="/customer?tab=offers" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                My Offers
              </Link>
              <Link href="/customer?tab=visits" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                My Visits
              </Link>
              <Link href="/customer?tab=inquiries" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#0F2D4A]">
                Messages & Inquiries
              </Link>
            </>
          ) : user && userRole === 'admin' ? (
            <Link href="/admin" prefetch={false} onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#10B981]">
              Admin Console
            </Link>
          ) : (
            <>
              <Link href="/explore" onClick={() => setIsMobileMenuOpen(false)} className={`block py-2 text-base font-bold ${isActive('/explore') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}>
                Explore Properties
              </Link>
              <Link href="/explore?mode=wizard" onClick={() => setIsMobileMenuOpen(false)} className="block py-2 text-base font-bold text-[#10B981]">
                Find My Ideal Property
              </Link>
              <Link href="/how-it-works" onClick={() => setIsMobileMenuOpen(false)} className={`block py-2 text-base font-bold ${isActive('/how-it-works') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}>
                How It Works
              </Link>
              <Link href="/about" onClick={() => setIsMobileMenuOpen(false)} className={`block py-2 text-base font-bold ${isActive('/about') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}>
                About PropNexa
              </Link>
              <Link href="/help" onClick={() => setIsMobileMenuOpen(false)} className={`block py-2 text-base font-bold ${isActive('/help') || isActive('/faq') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}>
                Help & Support
              </Link>
              <Link href="/contact" onClick={() => setIsMobileMenuOpen(false)} className={`block py-2 text-base font-bold ${isActive('/contact') ? 'text-[#10B981]' : 'text-[#0F2D4A]'}`}>
                Contact Us
              </Link>
            </>
          )}

          <div className="pt-4 border-t border-gray-100 flex flex-col gap-3">
            {user ? (
              <>
                <Link
                  href="/settings"
                  prefetch={false}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={buttonVariants({ variant: 'outline', className: 'w-full font-bold' })}
                >
                  My Profile
                </Link>
                <Button
                  variant="outline"
                  disabled={isSigningOut}
                  onClick={() => {
                    setIsMobileMenuOpen(false)
                    handleSignOut()
                  }}
                  className="w-full font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
                >
                  {isSigningOut ? 'Signing out...' : 'Logout'}
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={buttonVariants({ variant: 'outline', className: 'w-full font-bold' })}
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={buttonVariants({ variant: 'secondary', className: 'w-full font-bold' })}
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
