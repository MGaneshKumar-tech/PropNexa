import React from 'react'

interface LogoProps {
  variant?: 'full' | 'icon' | 'white'
  size?: 'sm' | 'md' | 'lg'
  className?: string
  showTagline?: boolean
}

export function Logo({
  variant = 'full',
  size = 'md',
  className = '',
  showTagline = false,
}: LogoProps) {
  const dimensions = {
    sm: { icon: 32, text: 'text-lg', tagline: 'text-[9px]' },
    md: { icon: 40, text: 'text-xl', tagline: 'text-[10px]' },
    lg: { icon: 52, text: 'text-3xl', tagline: 'text-xs' },
  }

  const dim = dimensions[size]
  const isWhite = variant === 'white'

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {/* Abstract 'P' Emblem with Architectural Skyline & Tech Orbit */}
      <svg
        width={dim.icon}
        height={dim.icon}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-300 hover:scale-105"
        aria-label="PropNexa Brand Logo Emblem"
      >
        <defs>
          <linearGradient id="propnexa-navy" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0F2D4A" />
            <stop offset="100%" stopColor="#1A4974" />
          </linearGradient>
          <linearGradient id="propnexa-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="propnexa-orbit" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D1F7E7" />
            <stop offset="50%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#34D399" />
          </linearGradient>
          <filter id="subtle-shadow" x="-10%" y="-10%" width="120%" height="120%">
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
          fill="url(#propnexa-navy)"
          filter="url(#subtle-shadow)"
        />

        {/* Building Window Detailing on Stem */}
        <rect x="25" y="26" width="8" height="6" rx="1.5" fill="#D1F7E7" opacity="0.8" />
        <rect x="25" y="36" width="8" height="6" rx="1.5" fill="#D1F7E7" opacity="0.8" />
        <rect x="25" y="46" width="8" height="6" rx="1.5" fill="#D1F7E7" opacity="0.8" />
        <rect x="25" y="56" width="8" height="6" rx="1.5" fill="#D1F7E7" opacity="0.8" />

        {/* P Upper Loop (Roof & Modern Structure) */}
        <path
          d="M 38 18 H 64 C 76 18 84 26 84 38 C 84 50 76 58 64 58 H 38 V 18 Z"
          fill="url(#propnexa-emerald)"
          filter="url(#subtle-shadow)"
        />

        {/* Inner Cutout Window */}
        <path
          d="M 38 30 H 60 C 65 30 69 33 69 38 C 69 43 65 46 60 46 H 38 V 30 Z"
          fill={isWhite ? '#0F2D4A' : '#FAFCFB'}
        />

        {/* Sweeping Next-Gen Orbit Arc */}
        <path
          d="M 12 72 Q 45 92 86 64"
          stroke="url(#propnexa-orbit)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="86" cy="64" r="4.5" fill="#10B981" />
      </svg>

      {/* Wordmark & Optional Tagline */}
      {variant !== 'icon' && (
        <div className="flex flex-col">
          <div className={`font-extrabold tracking-tight leading-none ${dim.text}`}>
            <span className={isWhite ? 'text-white' : 'text-[#0F2D4A]'}>Prop</span>
            <span className="text-[#10B981]">Nexa</span>
          </div>
          {showTagline && (
            <span
              className={`font-bold tracking-widest uppercase mt-1 ${dim.tagline} ${
                isWhite ? 'text-slate-300' : 'text-gray-500'
              }`}
            >
              Property + Next-Gen Tech
            </span>
          )}
        </div>
      )}
    </div>
  )
}
