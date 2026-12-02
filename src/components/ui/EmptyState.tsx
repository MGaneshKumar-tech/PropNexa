import React from 'react'
import { FolderOpen } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/Button'

interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  actionHref?: string
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center text-center p-8 sm:p-12 bg-white rounded-2xl border border-dashed border-gray-200 ${className}`}>
      <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mb-4 shadow-xs">
        {icon || <FolderOpen className="w-7 h-7 text-[#10B981]" />}
      </div>
      <h3 className="text-lg font-bold text-[#0F2D4A] mb-1.5">{title}</h3>
      <p className="text-xs sm:text-sm text-gray-500 max-w-sm mb-6 leading-relaxed">{description}</p>
      
      {actionLabel && (
        actionHref ? (
          <a href={actionHref} className={buttonVariants({ variant: 'primary', size: 'sm', className: 'font-bold' })}>
            {actionLabel}
          </a>
        ) : (
          <Button variant="primary" size="sm" onClick={onAction} className="font-bold">
            {actionLabel}
          </Button>
        )
      )}
    </div>
  )
}
