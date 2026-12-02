'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { 
  User, 
  Lock, 
  Bell, 
  FileText, 
  LogOut, 
  Trash2, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle,
  Save,
  Loader2
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { FileUpload } from '@/components/ui/FileUpload'
import { createClient } from '@/lib/supabase/client'
import { uploadOwnershipDocument } from '@/lib/supabase/storage'
import { fetchOwnProfile, updateOwnProfile } from '@/lib/security/profileAccess.ts'
import { usePortalSession } from '@/components/providers/PortalSessionProvider'

export default function SettingsPage() {
  const router = useRouter()
  const portalSession = usePortalSession()
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'preferences' | 'vault' | 'danger'>('profile')
  const [isLoading, setIsLoading] = useState(!portalSession)
  const [isSaving, setIsSaving] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(portalSession?.userId ?? null)

  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)

  // Profile Form State
  const [profile, setProfile] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: 'customer',
  })

  // Security Form State
  const [security, setSecurity] = useState({
    newPassword: '',
    confirmPassword: '',
  })

  // Preferences State
  const [preferences, setPreferences] = useState({
    emailAlerts: true,
    applicationUpdates: true,
    propertyAlerts: false,
    verificationNotifications: true,
  })

  // Vault State
  const [vaultFiles, setVaultFiles] = useState<string[]>([])

  useEffect(() => {
    async function loadUserProfile() {
      try {
        const supabase = createClient()
        let resolvedUserId = portalSession?.userId ?? null

        if (portalSession?.userId) {
          setUserId(portalSession.userId)
          setProfile({
            fullName: portalSession.fullName || '',
            email: portalSession.email || '',
            phone: portalSession.phone || '',
            role: portalSession.role || 'customer',
          })
          setIsLoading(false)
        } else {
          const { data: { user }, error: userError } = await supabase.auth.getUser()

          if (userError || !user) {
            router.push('/login?redirect=/settings')
            return
          }

          resolvedUserId = user.id
          setUserId(user.id)

          // Query own profile via column-safe SECURITY DEFINER RPC
          const prof = await fetchOwnProfile(supabase, user.id)

          if (prof) {
            setProfile({
              fullName: prof.full_name || '',
              email: prof.email || user.email || '',
              phone: prof.phone || '',
              role: prof.role || 'customer',
            })
          } else {
            setProfile({
              fullName: user.user_metadata?.full_name || '',
              email: user.email || '',
              phone: user.user_metadata?.phone || '',
              role: user.user_metadata?.role === 'owner' ? 'owner' : 'customer',
            })
          }
        }

        if (resolvedUserId) {
          // Fetch any existing ownership documents for vault
          const { data: docs } = await supabase
            .from('property_documents')
            .select('document_type, document_url')
            .eq('owner_id', resolvedUserId)

          if (docs && docs.length > 0) {
            setVaultFiles(docs.map((d) => `${d.document_type.toUpperCase()}: ${d.document_url.split('/').pop()}`))
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to load profile'
        setErrorMessage(msg)
      } finally {
        setIsLoading(false)
      }
    }

    loadUserProfile()
  }, [portalSession, router])

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavedSuccess(null)
    setErrorMessage(null)
    setIsSaving(true)

    try {
      if (!userId) throw new Error('Not authenticated')

      const supabase = createClient()
      const { error: updateError } = await updateOwnProfile(supabase, userId, {
        full_name: profile.fullName,
        phone: profile.phone,
      })

      if (updateError) throw new Error(updateError)

      setSavedSuccess('Profile updated successfully!')
      setTimeout(() => setSavedSuccess(null), 4000)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile'
      setErrorMessage(msg)
    } finally {
      setIsSaving(false)
    }
  }

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavedSuccess(null)
    setErrorMessage(null)

    if (security.newPassword.length < 6) {
      setErrorMessage('New password must be at least 6 characters long.')
      return
    }

    if (security.newPassword !== security.confirmPassword) {
      setErrorMessage('Passwords do not match.')
      return
    }

    setIsSaving(true)

    try {
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({
        password: security.newPassword,
      })

      if (error) throw error

      setSavedSuccess('Password updated successfully!')
      setSecurity({ newPassword: '', confirmPassword: '' })
      setTimeout(() => setSavedSuccess(null), 4000)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to change password'
      setErrorMessage(msg)
    } finally {
      setIsSaving(false)
    }
  }

  const handleSignOut = async () => {
    const supabase = createClient()
    await Promise.allSettled([
      fetch('/api/auth/logout', { method: 'POST' }),
      supabase.auth.signOut({ scope: 'local' }),
    ])
    window.location.assign('/login')
  }

  const handleVaultUpload = async (files: File[]) => {
    if (!userId || files.length === 0) return
    setSavedSuccess(null)
    setErrorMessage(null)

    try {
      for (const file of files) {
        const uploadRes = await uploadOwnershipDocument(file, userId, 'vault')
        if (uploadRes.error) {
          throw new Error(uploadRes.error)
        }
        setVaultFiles((prev) => [...prev, file.name])
      }
      setSavedSuccess(`Uploaded ${files.length} document(s) to encrypted vault!`)
      setTimeout(() => setSavedSuccess(null), 4000)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed'
      setErrorMessage(msg)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Header Banner */}
        <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
              My Profile &amp; Account Console
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Profile &amp; Account Settings</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Manage your verified user profile, notification preferences, and security credentials.
            </p>
          </div>
          <Link
            href={profile.role === 'owner' ? '/owner' : profile.role === 'admin' ? '/admin' : '/customer'}
            className={buttonVariants({
              variant: 'outline',
              className: 'shrink-0 font-bold border-slate-600 text-white bg-transparent hover:bg-slate-800',
            })}
          >
            Back to {profile.role === 'owner' ? 'Owner Portal' : profile.role === 'admin' ? 'Admin Console' : 'Customer Dashboard'}
          </Link>
        </div>

        {savedSuccess && (
          <div className="flex items-center gap-2 bg-emerald-50 text-[#0F2D4A] border border-emerald-200 p-4 rounded-2xl text-xs font-bold animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
            <span>{savedSuccess}</span>
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 bg-rose-50 text-rose-700 border border-rose-200 p-4 rounded-2xl text-xs font-bold animate-in fade-in">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Main Grid: Sidebar Tabs + Settings Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Sidebar Nav */}
          <div className="lg:col-span-3 space-y-2">
            <Card className="p-2 border-gray-200">
              <nav className="flex flex-col space-y-1 text-xs font-bold">
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`w-full p-3 rounded-xl flex items-center gap-3 transition-colors text-left ${
                    activeTab === 'profile'
                      ? 'bg-[#0F2D4A] text-white'
                      : 'text-gray-700 hover:bg-slate-50'
                  }`}
                >
                  <User className="w-4 h-4 text-[#10B981]" />
                  <span>Profile Information</span>
                </button>

                <button
                  onClick={() => setActiveTab('security')}
                  className={`w-full p-3 rounded-xl flex items-center gap-3 transition-colors text-left ${
                    activeTab === 'security'
                      ? 'bg-[#0F2D4A] text-white'
                      : 'text-gray-700 hover:bg-slate-50'
                  }`}
                >
                  <Lock className="w-4 h-4 text-[#10B981]" />
                  <span>Account Security</span>
                </button>

                <button
                  onClick={() => setActiveTab('preferences')}
                  className={`w-full p-3 rounded-xl flex items-center gap-3 transition-colors text-left ${
                    activeTab === 'preferences'
                      ? 'bg-[#0F2D4A] text-white'
                      : 'text-gray-700 hover:bg-slate-50'
                  }`}
                >
                  <Bell className="w-4 h-4 text-[#10B981]" />
                  <span>Notification Preferences</span>
                </button>

                {profile.role === 'owner' && (
                <button
                  onClick={() => setActiveTab('vault')}
                  className={`w-full p-3 rounded-xl flex items-center gap-3 transition-colors text-left ${
                    activeTab === 'vault'
                      ? 'bg-[#0F2D4A] text-white'
                      : 'text-gray-700 hover:bg-slate-50'
                  }`}
                >
                  <FileText className="w-4 h-4 text-[#10B981]" />
                  <span>Ownership Document Vault</span>
                </button>
                )}

                <button
                  onClick={() => setActiveTab('danger')}
                  className={`w-full p-3 rounded-xl flex items-center gap-3 transition-colors text-left ${
                    activeTab === 'danger'
                      ? 'bg-rose-600 text-white'
                      : 'text-rose-600 hover:bg-rose-50'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Danger Zone & Logout</span>
                </button>
              </nav>
            </Card>
          </div>

          {/* Content Panel */}
          <div className="lg:col-span-9">
            
            {/* PROFILE TAB */}
            {activeTab === 'profile' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <User className="w-5 h-5 text-[#10B981]" /> User Profile Details
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Update your public name, contact email, and verified user role.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {isLoading ? (
                    <div className="flex items-center justify-center p-8 text-gray-400 gap-2 text-xs">
                      <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
                      <span>Loading profile...</span>
                    </div>
                  ) : (
                    <form onSubmit={handleProfileSave} className="space-y-4">
                      <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
                        <div className="w-16 h-16 rounded-full bg-[#0F2D4A] text-white font-extrabold flex items-center justify-center text-xl uppercase">
                          {profile.fullName.slice(0, 2) || 'PN'}
                        </div>
                        <div>
                          <Badge variant="mint" className="mb-1 uppercase tracking-wider">{profile.role}</Badge>
                          <p className="text-xs text-gray-500">Authenticated via Supabase Auth</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label="Full Name"
                          value={profile.fullName}
                          onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                          required
                        />
                        <Input
                          label="Email Address (Login ID)"
                          type="email"
                          value={profile.email}
                          disabled
                          className="bg-gray-50 cursor-not-allowed"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label="Phone Number"
                          value={profile.phone}
                          onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                          placeholder="+91 98401 23456"
                        />
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                            Account Role
                          </label>
                          <input
                            type="text"
                            value={profile.role === 'owner' ? 'Property Owner' : profile.role === 'admin' ? 'Platform Administrator' : 'Customer'}
                            disabled
                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 cursor-not-allowed"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-2">
                        <Button type="submit" variant="primary" disabled={isSaving} className="font-bold gap-1.5">
                          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                          Save Profile Changes
                        </Button>
                      </div>
                    </form>
                  )}
                </CardContent>
              </Card>
            )}

            {/* SECURITY TAB */}
            {activeTab === 'security' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Lock className="w-5 h-5 text-[#10B981]" /> Account Security & Password
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Update your account password securely using Supabase Auth.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <form onSubmit={handlePasswordUpdate} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="relative">
                        <Input
                          label="New Password"
                          type={showNewPassword ? 'text' : 'password'}
                          placeholder="Minimum 6 characters"
                          value={security.newPassword}
                          onChange={(e) => setSecurity({ ...security, newPassword: e.target.value })}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-8 text-gray-400 hover:text-gray-600"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      <Input
                        label="Confirm New Password"
                        type="password"
                        placeholder="Re-enter new password"
                        value={security.confirmPassword}
                        onChange={(e) => setSecurity({ ...security, confirmPassword: e.target.value })}
                        required
                      />
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button type="submit" variant="primary" disabled={isSaving} className="font-bold gap-1.5">
                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                        Update Password
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* PREFERENCES TAB */}
            {activeTab === 'preferences' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Bell className="w-5 h-5 text-[#10B981]" /> Notification Preferences
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-gray-200">
                    <div>
                      <span className="font-bold text-[#0F2D4A] block">Email Notifications</span>
                      <span className="text-gray-500">Receive application updates and inquiry responses via email.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.emailAlerts}
                      onChange={(e) => setPreferences({ ...preferences, emailAlerts: e.target.checked })}
                      className="w-4 h-4 text-[#10B981] rounded accent-[#10B981]"
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-gray-200">
                    <div>
                      <span className="font-bold text-[#0F2D4A] block">Title Verification Alerts</span>
                      <span className="text-gray-500">Receive instant alerts when document verification stages update.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.verificationNotifications}
                      onChange={(e) => setPreferences({ ...preferences, verificationNotifications: e.target.checked })}
                      className="w-4 h-4 text-[#10B981] rounded accent-[#10B981]"
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-gray-200">
                    <div>
                      <span className="font-bold text-[#0F2D4A] block">Property Match Alerts</span>
                      <span className="text-gray-500">Receive automated recommendations for verified listings matching your preferences.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.propertyAlerts}
                      onChange={(e) => setPreferences({ ...preferences, propertyAlerts: e.target.checked })}
                      className="w-4 h-4 text-[#10B981] rounded accent-[#10B981]"
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            {/* DOCUMENT VAULT TAB */}
            {activeTab === 'vault' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="w-5 h-5 text-[#10B981]" /> Private Encrypted Document Vault
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Upload and manage private title evidence, Aadhaar copies, Patta documents, and tax receipts.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FileUpload
                    label="Upload Private Documents to Supabase Storage"
                    accept=".pdf,.png,.jpg,.jpeg"
                    multiple={true}
                    onFilesSelected={handleVaultUpload}
                    existingFiles={vaultFiles}
                  />
                </CardContent>
              </Card>
            )}

            {/* DANGER ZONE TAB */}
            {activeTab === 'danger' && (
              <Card className="border-rose-200 bg-rose-50/20">
                <CardHeader>
                  <CardTitle className="text-base text-rose-700 flex items-center gap-2">
                    <Trash2 className="w-5 h-5" /> Danger Zone
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-rose-200">
                    <div>
                      <span className="font-bold text-gray-800 block">Sign Out of Account</span>
                      <span className="text-gray-500">Terminate active session across this browser securely.</span>
                    </div>
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={handleSignOut}
                      className="font-bold text-rose-600 hover:bg-rose-50 border-rose-300"
                    >
                      <LogOut className="w-4 h-4 mr-1" /> Sign Out
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

          </div>

        </div>

      </main>

      <Footer />
    </div>
  )
}

