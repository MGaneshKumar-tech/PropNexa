'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { 
  User, 
  ShieldCheck, 
  Lock, 
  Bell, 
  FileText, 
  LogOut, 
  Trash2, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle,
  Save
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { FileUpload } from '@/components/ui/FileUpload'

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'preferences' | 'vault' | 'danger'>('profile')
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)

  // Profile Form State
  const [profile, setProfile] = useState({
    fullName: 'R. Sundaram',
    email: 'sundaram.nri@example.com',
    phone: '+91 98401 23456',
    role: 'Property Owner / NRI',
  })

  // Security Form State
  const [security, setSecurity] = useState({
    currentPassword: '',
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setSavedSuccess(true)
    setTimeout(() => setSavedSuccess(false), 3000)
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Header Banner */}
        <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl space-y-2">
          <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
            Account Console
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Profile & Account Settings</h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Manage your user profile, document vault, notification preferences, and security credentials.
          </p>
        </div>

        {savedSuccess && (
          <div className="flex items-center gap-2 bg-emerald-50 text-[#0F2D4A] border border-emerald-200 p-4 rounded-2xl text-xs font-bold animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
            Settings saved successfully!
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

                <button
                  onClick={() => setActiveTab('vault')}
                  className={`w-full p-3 rounded-xl flex items-center gap-3 transition-colors text-left ${
                    activeTab === 'vault'
                      ? 'bg-[#0F2D4A] text-white'
                      : 'text-gray-700 hover:bg-slate-50'
                  }`}
                >
                  <FileText className="w-4 h-4 text-[#10B981]" />
                  <span>Private Document Vault</span>
                </button>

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
                    Update your public name, contact email, and primary user role.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <form onSubmit={handleSave} className="space-y-4">
                    <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
                      <div className="w-16 h-16 rounded-full bg-[#0F2D4A] text-white font-extrabold flex items-center justify-center text-xl">
                        RS
                      </div>
                      <div>
                        <Badge variant="mint" className="mb-1">{profile.role}</Badge>
                        <p className="text-xs text-gray-500">Account verified via Supabase Auth</p>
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
                        label="Email Address"
                        type="email"
                        value={profile.email}
                        onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Input
                        label="Phone Number"
                        value={profile.phone}
                        onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                        required
                      />
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                          Active Role
                        </label>
                        <select
                          value={profile.role}
                          onChange={(e) => setProfile({ ...profile, role: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          <option value="Customer (Tenant/Buyer)">Customer (Tenant/Buyer)</option>
                          <option value="Property Owner / NRI">Property Owner / NRI</option>
                          <option value="Platform Administrator">Platform Administrator</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button type="submit" variant="primary" className="font-bold gap-1.5">
                        <Save className="w-4 h-4" /> Save Profile Changes
                      </Button>
                    </div>
                  </form>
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
                    Manage password security and active authentication sessions.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <form onSubmit={handleSave} className="space-y-4">
                    <div className="relative">
                      <Input
                        label="Current Password"
                        type={showCurrentPassword ? 'text' : 'password'}
                        placeholder="••••••••"
                        value={security.currentPassword}
                        onChange={(e) => setSecurity({ ...security, currentPassword: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-8 text-gray-400 hover:text-gray-600"
                      >
                        {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="relative">
                        <Input
                          label="New Password"
                          type={showNewPassword ? 'text' : 'password'}
                          placeholder="Minimum 8 characters"
                          value={security.newPassword}
                          onChange={(e) => setSecurity({ ...security, newPassword: e.target.value })}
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
                      />
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button type="submit" variant="primary" className="font-bold gap-1.5">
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
                      className="w-4 h-4 text-[#10B981] rounded"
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
                      className="w-4 h-4 text-[#10B981] rounded"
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
                    View uploaded identity proofs, Patta deeds, and tax receipts.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FileUpload
                    label="Upload Additional Private Documents"
                    accept=".pdf,.png,.jpg,.jpeg"
                    multiple={true}
                    existingFiles={['Patta_Certificate_Adyar.pdf', 'Encumbrance_2026.pdf', 'Aadhaar_Verified.pdf']}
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
                      <span className="text-gray-500">End active session across this browser.</span>
                    </div>
                    <Link href="/login">
                      <Button variant="outline" className="font-bold text-rose-600 hover:bg-rose-50">
                        <LogOut className="w-4 h-4 mr-1" /> Sign Out
                      </Button>
                    </Link>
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
