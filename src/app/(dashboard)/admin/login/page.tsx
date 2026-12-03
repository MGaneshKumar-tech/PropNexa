'use client'

import React, { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ShieldCheck, ArrowRight, AlertCircle, Eye, EyeOff, Lock } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'

function AdminLoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectPath = searchParams.get('redirect')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setErrorMsg(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !password) {
      setErrorMsg('Invalid email or password.')
      return
    }

    setLoading(true)
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 15000)
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ email: trimmedEmail, password, redirect: redirectPath }),
      })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setErrorMsg(data.error || 'Invalid email or password.')
        setLoading(false)
        return
      }

      router.replace(data.redirectTo || '/admin')
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Administrator sign-in timed out. Please retry.'
          : 'Unable to complete administrator authentication.'
      )
      setLoading(false)
    } finally {
      clearTimeout(timeoutId)
    }
  }

  return (
    <Card className="w-full max-w-md shadow-xl border-slate-200">
      <CardHeader className="text-center space-y-2">
        <Badge variant="mint" className="mx-auto w-fit gap-1">
          <Lock className="w-3.5 h-3.5 text-[#10B981]" /> Internal Admin Console
        </Badge>
        <CardTitle className="text-2xl font-extrabold text-[#0F2D4A]">Administrator Sign In</CardTitle>
        <CardDescription className="text-xs">
          Authorized platform administrator credentials are verified strictly against the database.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {errorMsg && (
          <div className="flex items-start gap-2 bg-rose-50 text-rose-700 p-3 rounded-xl border border-rose-200 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            label="Administrator Email"
            type="email"
            placeholder="admin@example.com"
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

          <Button type="submit" variant="primary" size="lg" disabled={loading} className="w-full font-bold gap-2">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            {loading ? 'Verifying...' : 'Sign In to Admin Console'}
            {!loading && <ArrowRight className="w-4 h-4" />}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAFCFB] px-4 py-12">
      <Suspense fallback={<div className="text-xs text-gray-500">Loading...</div>}>
        <AdminLoginForm />
      </Suspense>
    </div>
  )
}
