'use client'

import React, { useState, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ShieldCheck, ArrowRight, AlertCircle, Eye, EyeOff } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'

import { createClient } from '@/lib/supabase/client'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectPath = searchParams.get('redirect')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'customer' | 'owner' | 'admin'>('customer')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (!email || !password) {
      setErrorMsg('Please enter both email address and password.')
      return
    }

    setLoading(true)

    try {
      const supabase = createClient()

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (authError) {
        if (authError.message.includes('Invalid login credentials')) {
          setErrorMsg('Invalid email address or password. Please check your credentials and try again.')
        } else if (authError.message.includes('Email not confirmed')) {
          setErrorMsg('Your email address has not been verified. Please check your inbox for the confirmation link.')
        } else if (authError.message.includes('Invalid API key') || authError.message.includes('invalid api key') || authError.message.includes('apiKey')) {
          setErrorMsg('Invalid Supabase API Key. Please open .env.local and replace "your-supabase-anon-key-here" with your actual anon public key from Supabase Dashboard -> Project Settings -> API.')
        } else if (authError.message.includes('Failed to fetch') || authError.message.includes('fetch failed')) {
          setErrorMsg('Unable to connect to Supabase authentication server. Please ensure your internet connection is active and update your Supabase Anon Key in .env.local.')
        } else {
          setErrorMsg(authError.message)
        }
        setLoading(false)
        return
      }

      if (authData.user) {
        // Fetch user profile from database to determine true role
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', authData.user.id)
          .single()
        const userRole = profile?.role || authData.user.user_metadata?.role || 'customer'

        router.refresh()

        if (redirectPath) {
          router.push(redirectPath)
        } else {
          if (userRole === 'owner') router.push('/owner')
          else if (userRole === 'admin') router.push('/admin')
          else router.push('/customer')
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred during authentication.'
      setErrorMsg(msg)
    } finally {
      setLoading(false)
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
          Access your property applications, listing title evidence, or moderation queue.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        
        {/* Role Switcher */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
            Sign In Role Portal
          </label>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold text-center">
            <button
              type="button"
              onClick={() => setRole('customer')}
              className={`py-2 rounded-lg transition-all ${
                role === 'customer' ? 'bg-white text-[#0F2D4A] shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Customer
            </button>
            <button
              type="button"
              onClick={() => setRole('owner')}
              className={`py-2 rounded-lg transition-all ${
                role === 'owner' ? 'bg-white text-[#0F2D4A] shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Owner / NRI
            </button>
            <button
              type="button"
              onClick={() => setRole('admin')}
              className={`py-2 rounded-lg transition-all ${
                role === 'admin' ? 'bg-white text-[#0F2D4A] shadow-xs' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Admin
            </button>
          </div>
        </div>

        {searchParams.get('verified') && (
          <div className="flex items-center gap-2 bg-emerald-50 text-[#10B981] p-3 rounded-xl border border-emerald-200 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#10B981]" />
            <span>Email verification completed! Please enter your credentials to sign in.</span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 bg-rose-50 text-rose-700 p-3 rounded-xl border border-rose-200 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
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
              className="absolute right-3 top-8 text-gray-400 hover:text-gray-600"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 text-gray-600 cursor-pointer">
              <input type="checkbox" className="w-4 h-4 text-[#10B981] rounded" />
              Remember me
            </label>
            <a href="#" className="text-[#10B981] hover:underline font-semibold">
              Forgot password?
            </a>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={loading}
            className="w-full font-bold gap-2"
          >
            {loading ? 'Authenticating...' : `Sign In as ${role.toUpperCase()}`}
            {!loading && <ArrowRight className="w-4 h-4" />}
          </Button>
        </form>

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
        <Suspense fallback={
          <div className="p-8 text-center text-xs text-gray-500">Loading auth portal...</div>
        }>
          <LoginForm />
        </Suspense>
      </main>

      <Footer />
    </div>
  )
}
