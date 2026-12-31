'use client'

import React, { useState, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  UserCheck,
  Building2,
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'

import { createClient, resetSupabaseAuthCooldown } from '@/lib/supabase/client'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectPath = searchParams.get('redirect')
  const portalParam = searchParams.get('portal')
  const urlErrorParam = searchParams.get('error')

  const initialUrlError =
    urlErrorParam === 'missing_profile'
      ? 'Your authenticated user profile was not found in the database. Please register again or contact support.'
      : urlErrorParam === 'auth_callback_failed'
      ? 'Authentication link could not be completed. Please sign in with your credentials.'
      : urlErrorParam === 'session_expired'
      ? 'Your session has expired. Please sign in again.'
      : urlErrorParam === 'service_unavailable'
      ? 'PropNexa could not reach the authentication server right now. Please try again in a moment.'
      : null

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'customer' | 'owner'>(
    portalParam === 'owner' ? 'owner' : 'customer'
  )
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(initialUrlError)
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null)
  const [resendingConfirm, setResendingConfirm] = useState(false)
  const [resetMode, setResetMode] = useState(false)
  const [resetMsg, setResetMsg] = useState<string | null>(null)

  const handleRoleSwitch = (nextRole: 'customer' | 'owner') => {
    if (loading) return
    setRole(nextRole)
    setErrorMsg(null)
    setResetMsg(null)
    setUnconfirmedEmail(null)
  }

  const handleResendConfirmation = async () => {
    if (!unconfirmedEmail || resendingConfirm) return
    setResendingConfirm(true)
    setErrorMsg(null)
    setResetMsg(null)
    try {
      const supabase = createClient()
      const redirectUrl =
        typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: unconfirmedEmail,
        options: { emailRedirectTo: redirectUrl },
      })
      if (error) {
        setErrorMsg(error.message)
      } else {
        setResetMsg(
          `Confirmation link re-sent to ${unconfirmedEmail}. Please open it or confirm the account in Supabase Authentication settings.`
        )
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resend confirmation email.')
    } finally {
      setResendingConfirm(false)
    }
  }

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setErrorMsg(null)
    setResetMsg(null)
    if (!EMAIL_REGEX.test(email.trim())) {
      setErrorMsg('Please enter your registered email address first.')
      return
    }
    setLoading(true)
    resetSupabaseAuthCooldown()
    try {
      const supabase = createClient()
      const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/settings` : undefined
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
      if (error) {
        setErrorMsg(error.message)
      } else {
        setResetMsg('If an account exists for that email, a password reset link has been sent.')
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to request password reset.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    setErrorMsg(null)
    setResetMsg(null)
    setUnconfirmedEmail(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!EMAIL_REGEX.test(trimmedEmail) || !password) {
      setErrorMsg('Invalid email or password.')
      return
    }

    setLoading(true)
    resetSupabaseAuthCooldown()

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 15000)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          email: trimmedEmail,
          password,
          portal: role,
          redirect: redirectPath,
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        if (data.code === 'EMAIL_NOT_CONFIRMED') {
          setUnconfirmedEmail(trimmedEmail)
        }
        setErrorMsg(data.error || 'Invalid email or password.')
        setLoading(false)
        return
      }

      const targetPath = data.redirectTo || (role === 'owner' ? '/owner' : '/customer')
      router.replace(targetPath)
    } catch (err: unknown) {
      const msg =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Sign-in timed out. Please check your connection and try again.'
          : err instanceof Error
          ? err.message
          : 'Unable to connect to authentication server.'
      setErrorMsg(msg)
      setLoading(false)
    } finally {
      clearTimeout(timeoutId)
    }
  }

  return (
    <Card className="w-full shadow-lg border-gray-200">
      <CardHeader className="text-center space-y-2">
        <Badge variant="mint" className="mx-auto w-fit gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" /> Secure Supabase Auth Portal
        </Badge>
        <CardTitle className="text-2xl font-extrabold text-[#0F2D4A]">Sign In to PropNexa</CardTitle>
        <CardDescription className="text-xs">
          {role === 'owner'
            ? 'Property Owner login for managing listings, inquiries, offers, and visits.'
            : 'Customer login for property discovery, saved listings, offers, and visit bookings.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
            Select Portal
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl text-xs font-bold text-center">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleRoleSwitch('customer')}
              className={`py-2.5 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                role === 'customer' ? 'bg-white text-[#0F2D4A] shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-[#10B981]" />
              Customer
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleRoleSwitch('owner')}
              className={`py-2.5 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                role === 'owner' ? 'bg-white text-[#0F2D4A] shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-[#10B981]" />
              Property Owner
            </button>
          </div>
          <p className="text-[11px] text-gray-500 mt-1.5 text-center">
            Credentials are validated strictly against your registered {role === 'owner' ? 'Property Owner' : 'Customer'} account.
          </p>
        </div>

        {resetMsg && (
          <div className="flex items-center gap-2 bg-emerald-50 text-emerald-800 p-3 rounded-xl border border-emerald-200 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#10B981]" />
            <span>{resetMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="space-y-2 bg-rose-50 text-rose-700 p-3 rounded-xl border border-rose-200 text-xs">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            {unconfirmedEmail && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={resendingConfirm}
                onClick={handleResendConfirmation}
                className="text-[11px] font-bold bg-white border-rose-200 text-rose-700 hover:bg-rose-100"
              >
                {resendingConfirm ? 'Sending Link...' : 'Resend Confirmation Email'}
              </Button>
            )}
          </div>
        )}

        {resetMode ? (
          <form onSubmit={handlePasswordReset} noValidate className="space-y-4">
            <Input
              label="Registered Email Address"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  setResetMode(false)
                  setErrorMsg(null)
                  setResetMsg(null)
                }}
                className="font-bold"
              >
                Back to Sign In
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={loading}
                className="flex-1 font-bold"
              >
                {loading ? 'Sending...' : 'Send Reset Link'}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-8 text-gray-400 hover:text-gray-600 cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-gray-500">Protected by Supabase Auth</span>
              <button
                type="button"
                onClick={() => {
                  setResetMode(true)
                  setErrorMsg(null)
                  setResetMsg(null)
                }}
                className="text-[#10B981] hover:underline font-semibold cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={loading}
              className="w-full font-bold gap-2"
            >
              {loading
                ? 'Authenticating...'
                : `Sign In as ${role === 'owner' ? 'Property Owner' : 'Customer'}`}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>
        )}

        <div className="pt-4 border-t border-gray-100 text-center text-xs text-gray-600">
          Don&apos;t have a PropNexa account?{' '}
          <Link href="/register" className="text-[#10B981] font-bold hover:underline">
            Create an Account
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-md mx-auto px-4 py-12 w-full flex items-center justify-center">
        <Suspense fallback={<div className="p-8 text-center text-xs text-gray-500">Loading auth portal...</div>}>
          <LoginForm />
        </Suspense>
      </main>

      <Footer />
    </div>
  )
}
