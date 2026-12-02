import React from 'react'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { PortalSessionProvider } from '@/components/providers/PortalSessionProvider'

export default async function SettingsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const authResult = await requireAuth()

  if (!authResult.success) {
    if (authResult.status === 403) {
      redirect('/login?error=missing_profile')
    }
    redirect('/login?redirect=/settings')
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
      {children}
    </PortalSessionProvider>
  )
}
