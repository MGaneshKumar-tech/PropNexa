import React from 'react'
import { cn } from './Button'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'primary' | 'emerald' | 'mint' | 'warning' | 'danger' | 'neutral'
}

export function Badge({ className, variant = 'primary', children, ...props }: BadgeProps) {
  const variants = {
    primary: 'bg-[#0F2D4A]/10 text-[#0F2D4A] border-[#0F2D4A]/20',
    emerald: 'bg-[#10B981]/10 text-[#10B981] border-[#10B981]/20',
    mint: 'bg-[#D1F7E7] text-[#0F2D4A] border-[#10B981]/30',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    neutral: 'bg-gray-100 text-gray-700 border-gray-200',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border transition-colors',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
