'use client'

import React, { useEffect, useState } from 'react'

export function BrandedIntro() {
  const [phase, setPhase] = useState<'emblem' | 'motion' | 'wordmark' | 'tagline' | 'fadeout' | 'done'>('emblem')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const classList = document.documentElement.classList
      if (classList.contains('intro-done')) {
        const tDone = setTimeout(() => setPhase('done'), 0)
        return () => clearTimeout(tDone)
      }

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || classList.contains('intro-reduced')
      if (prefersReduced) {
        const tTag = setTimeout(() => setPhase('tagline'), 0)
        const tReduce = setTimeout(() => {
          setPhase('fadeout')
          classList.add('intro-revealing')
          setTimeout(() => {
            setPhase('done')
            classList.remove('intro-pending', 'intro-revealing', 'intro-reduced')
            classList.add('intro-done')
          }, 300)
        }, 300)
        return () => {
          clearTimeout(tTag)
          clearTimeout(tReduce)
        }
      }
    }

    // Sequence timeline (1.5-1.9s intro + 0.4s reveal transition):
    // 0.0s - 0.4s: emblem phase (Warm white bg + PropNexa emblem)
    // 0.4s - 1.0s: motion phase (Subtle building/orbit motion)
    // 1.0s - 1.5s: wordmark phase (PropNexa wordmark appears)
    // 1.5s - 1.9s: tagline phase ("Property + Next-Generation Technology")
    // 1.9s - 2.3s: fadeout phase (Smooth reveal transition into Home)
    // 2.3s+: done phase

    const t1 = setTimeout(() => setPhase('motion'), 400)
    const t2 = setTimeout(() => setPhase('wordmark'), 1000)
    const t3 = setTimeout(() => setPhase('tagline'), 1500)
    const t4 = setTimeout(() => {
      setPhase('fadeout')
      document.documentElement.classList.add('intro-revealing')
    }, 1900)

    const t5 = setTimeout(() => {
      setPhase('done')
      document.documentElement.classList.remove('intro-pending', 'intro-revealing')
      document.documentElement.classList.add('intro-done')
    }, 2300)

    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
      clearTimeout(t4)
      clearTimeout(t5)
    }
  }, [])

  if (phase === 'done') {
    return null
  }

  return (
    <div
      id="branded-intro-container"
      aria-hidden="true"
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#FAFCFB] transition-opacity duration-500 pointer-events-none ${
        phase === 'fadeout' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center justify-center text-center px-4">
        {/* SVG Emblem with refined orbit sweep */}
        <div className="relative mb-4">
          <svg
            width="90"
            height="90"
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="transform transition-transform duration-700 ease-out"
          >
            <defs>
              <linearGradient id="intro-navy" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0F2D4A" />
                <stop offset="100%" stopColor="#1A4974" />
              </linearGradient>
              <linearGradient id="intro-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
              <linearGradient id="intro-orbit" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#D1F7E7" />
                <stop offset="50%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#34D399" />
              </linearGradient>
              <filter id="intro-shadow" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#0F2D4A" floodOpacity="0.15" />
              </filter>
            </defs>

            {/* Base 'P' Stem (Architectural Tower) */}
            <rect
              x="20"
              y="18"
              width="18"
              height="64"
              rx="5"
              fill="url(#intro-navy)"
              filter="url(#intro-shadow)"
            />

            {/* Building Windows */}
            <rect x="25" y="26" width="8" height="6" rx="1.5" fill="#D1F7E7" opacity="0.9" />
            <rect x="25" y="36" width="8" height="6" rx="1.5" fill="#D1F7E7" opacity="0.9" />
            <rect x="25" y="46" width="8" height="6" rx="1.5" fill="#D1F7E7" opacity="0.9" />
            <rect x="25" y="56" width="8" height="6" rx="1.5" fill="#D1F7E7" opacity="0.9" />

            {/* P Upper Loop */}
            <path
              d="M 38 18 H 64 C 76 18 84 26 84 38 C 84 50 76 58 64 58 H 38 V 18 Z"
              fill="url(#intro-emerald)"
              filter="url(#intro-shadow)"
            />

            {/* Inner Cutout Window */}
            <path
              d="M 38 30 H 60 C 65 30 69 33 69 38 C 69 43 65 46 60 46 H 38 V 30 Z"
              fill="#FAFCFB"
            />

            {/* Sweeping Next-Gen Orbit Arc */}
            <path
              d="M 12 72 Q 45 92 86 64"
              stroke="url(#intro-orbit)"
              strokeWidth="6"
              strokeLinecap="round"
              className={`transition-all duration-700 ease-out ${
                phase !== 'emblem' ? 'opacity-100' : 'opacity-80'
              }`}
            />
            <circle cx="86" cy="64" r="4.5" fill="#10B981" />
          </svg>
        </div>

        {/* Wordmark */}
        <div
          className={`transition-all duration-500 transform ${
            phase === 'emblem' || phase === 'motion' ? 'opacity-0 translate-y-3 scale-95' : 'opacity-100 translate-y-0 scale-100'
          }`}
        >
          <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F2D4A] flex items-center gap-1 justify-center">
            <span>Prop</span>
            <span className="text-[#10B981]">Nexa</span>
          </div>
        </div>

        {/* Tagline */}
        <div
          className={`mt-2.5 transition-all duration-500 transform ${
            phase === 'tagline' || phase === 'fadeout'
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-2'
          }`}
        >
          <span className="text-xs font-bold tracking-[0.2em] uppercase text-gray-500">
            Property + Next-Generation Technology
          </span>
        </div>
      </div>
    </div>
  )
}

