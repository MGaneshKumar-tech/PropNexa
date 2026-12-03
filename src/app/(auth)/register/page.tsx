'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { UserCheck, Building2, Eye, EyeOff, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export default function RegisterPage() {
  const router = useRouter()
  const [role, setRole] = useState<'customer' | 'owner'>('customer')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [registeredSuccess, setRegisteredSuccess] = useState(false)
  const [emailVerificationSent, setEmailVerificationSent] = useState(false)

  const getPasswordStrength = (pass: string) => {
    if (!pass) return { text: 'Weak', score: 0 }
    if (pass.length < 6) return { text: 'Too Short', score: 1 }
    if (pass.length >= 8 && /[A-Z]/.test(pass) && /[0-9]/.test(pass)) {
      return { text: 'Strong', score: 3 }
    }
    return { text: 'Medium', score: 2 }
  }

  const strength = getPasswordStrength(password)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    setErrorMsg(null)

    const trimmedName = fullName.trim()
    const trimmedEmail = email.trim().toLowerCase()
    const trimmedPhone = phone.trim()

    if (trimmedName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).')
      return
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.')
      return
    }
    if (trimmedPhone.replace(/\D/g, '').length < 7) {
      setErrorMsg('Please enter a valid phone number.')
      return
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please verify.')
      return
    }
    if (!acceptedTerms) {
      setErrorMsg('You must agree to the Terms of Service and Privacy Policy.')
      return
    }

    const safeRole: 'customer' | 'owner' = role === 'owner' ? 'owner' : 'customer'
    setLoading(true)

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 15000)

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          password,
          role: safeRole,
          acceptedTerms,
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setErrorMsg(data.error || 'Registration failed. Please check your details and try again.')
        setLoading(false)
        return
      }

      if (data.authenticated && data.redirectTo) {
        setRegisteredSuccess(true)
        router.replace(data.redirectTo)
        return
      }

      if (data.requiresEmailConfirmation) {
        setEmailVerificationSent(true)
        setRegisteredSuccess(true)
        setLoading(false)
        return
      }

      setErrorMsg('Unexpected registration response. Please try signing in.')
      setLoading(false)
    } catch (err: unknown) {
      const msg =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Registration request timed out. Please try again.'
          : err instanceof Error
          ? err.message
          : 'Unable to reach registration service.'
      setErrorMsg(msg)
      setLoading(false)
    } finally {
      clearTimeout(timeoutId)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-lg mx-auto px-4 py-12 w-full flex items-center justify-center">
        <Card className="w-full shadow-lg border-gray-200">
          <CardHeader className="text-center space-y-2">
            <Badge variant="mint" className="mx-auto w-fit gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#10B981]" /> Join PropNexa Platform
            </Badge>
            <CardTitle className="text-2xl font-extrabold text-[#0F2D4A]">Create Your Account</CardTitle>
            <CardDescription className="text-xs">
              Register as a Customer or Property Owner to discover verified homes or submit title evidence.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {!registeredSuccess ? (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                    Select Account Type
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setRole('customer')}
                      className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        role === 'customer'
                          ? 'bg-[#0F2D4A] text-white border-[#0F2D4A] shadow-xs'
                          : 'bg-white border-gray-200 text-gray-700 hover:bg-slate-50'
                      }`}
                    >
                      <UserCheck className="w-4 h-4 text-[#10B981]" />
                      Customer
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => setRole('owner')}
                      className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        role === 'owner'
                          ? 'bg-[#0F2D4A] text-white border-[#0F2D4A] shadow-xs'
                          : 'bg-white border-gray-200 text-gray-700 hover:bg-slate-50'
                      }`}
                    >
                      <Building2 className="w-4 h-4 text-[#10B981]" />
                      Property Owner
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div className="flex items-start gap-2 bg-rose-50 text-rose-700 p-3 rounded-xl border border-rose-200 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <Input
                  label="Full Name"
                  placeholder="e.g. Ramesh Kumar"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="ramesh@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <Input
                    label="Phone Number"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

                  <Input
                    label="Confirm Password"
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>

                {password && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500">
                      <span>Password Strength:</span>
                      <span
                        className={
                          strength.score === 3
                            ? 'text-[#10B981]'
                            : strength.score === 2
                            ? 'text-amber-600'
                            : 'text-rose-600'
                        }
                      >
                        {strength.text}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          strength.score === 3
                            ? 'bg-[#10B981] w-full'
                            : strength.score === 2
                            ? 'bg-amber-500 w-2/3'
                            : 'bg-rose-500 w-1/3'
                        }`}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-2 pt-2 text-xs text-gray-600">
                  <input
                    type="checkbox"
                    id="terms"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="w-4 h-4 text-[#10B981] rounded mt-0.5"
                    required
                  />
                  <label htmlFor="terms">
                    I agree to the PropNexa{' '}
                    <Link href="/terms" className="text-[#10B981] font-bold hover:underline">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link href="/privacy" className="text-[#10B981] font-bold hover:underline">
                      Privacy Policy
                    </Link>
                  </label>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={loading}
                  className="w-full font-bold"
                >
                  {loading
                    ? 'Creating Account...'
                    : `Register as ${role === 'owner' ? 'Property Owner' : 'Customer'}`}
                </Button>
              </form>
            ) : emailVerificationSent ? (
              <div className="text-center py-6 space-y-4">
                <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
                <h3 className="text-lg font-bold text-[#0F2D4A]">Account Created — Confirmation Pending in Supabase</h3>
                <p className="text-xs text-gray-600 leading-relaxed max-w-sm mx-auto">
                  Your account for <strong className="text-gray-900">{email}</strong> was created, and Supabase Auth currently requires email confirmation before issuing a session (your email is not verified yet). Open the link sent to your inbox, or turn OFF <strong>Confirm email</strong> in Supabase Dashboard → Authentication → Providers → Email for instant demo registration.
                </p>
                <div className="pt-2">
                  <Link
                    href={`/login?portal=${role}`}
                    className={buttonVariants({ variant: 'primary', size: 'md', className: 'font-bold' })}
                  >
                    Proceed to Sign In
                  </Link>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 space-y-4">
                <CheckCircle2 className="w-12 h-12 text-[#10B981] mx-auto" />
                <h3 className="text-lg font-bold text-[#0F2D4A]">Account Created Successfully!</h3>
                <p className="text-xs text-gray-600">Opening your portal now...</p>
              </div>
            )}

            <div className="pt-4 border-t border-gray-100 text-center text-xs text-gray-600">
              Already have a PropNexa account?{' '}
              <Link href={`/login?portal=${role}`} className="text-[#10B981] font-bold hover:underline">
                Sign In
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  )
}
