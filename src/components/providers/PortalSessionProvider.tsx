'use client'

import React, { createContext, useContext } from 'react'
import type { PropNexaRole } from '@/lib/security/profileAccess'

export interface PortalSessionData {
  userId: string
  email: string
  fullName: string
  phone?: string
  role: PropNexaRole
}

const PortalSessionContext = createContext<PortalSessionData | null>(null)

export function PortalSessionProvider({
  session,
  children,
}: {
  session: PortalSessionData | null
  children: React.ReactNode
}) {
  return (
    <PortalSessionContext.Provider value={session}>
      {children}
    </PortalSessionContext.Provider>
  )
}

export function usePortalSession(): PortalSessionData | null {
  return useContext(PortalSessionContext)
}
