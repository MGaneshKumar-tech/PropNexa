import React from 'react'
import { Metadata } from 'next'
import Link from 'next/link'
import HelpPage, { metadata as helpMetadata } from '../help/page'

export const metadata: Metadata = {
  ...helpMetadata,
  title: 'Help & Support (FAQ) — PropNexa',
}

export default function FAQRedirectPage() {
  return <HelpPage />
}
