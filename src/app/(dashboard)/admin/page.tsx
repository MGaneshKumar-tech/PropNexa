import React from 'react'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { PortalSessionProvider } from '@/components/providers/PortalSessionProvider'
import AdminDashboardClient from './AdminDashboardClient'

export default async function AdminDashboardPage() {
  const authResult = await requireAuth()

  if (!authResult.success) {
    if (authResult.status === 403) {
      redirect('/login?error=missing_profile')
    }
    redirect('/admin/login?redirect=/admin')
  }

  const role = authResult.context.profile.role
  if (role === 'owner') {
    redirect('/owner')
  }
  if (role !== 'admin') {
    redirect('/customer')
  }

  return (
    <PortalSessionProvider
      session={{
        userId: authResult.context.user.id,
        email: authResult.context.user.email,
        fullName: authResult.context.profile.full_name,
        phone: authResult.context.profile.phone,
        role: authResult.context.profile.role,
      }}
    >
      <AdminDashboardClient />
    </PortalSessionProvider>
  )
}
