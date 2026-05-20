import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full text-xs font-semibold px-2 py-0.5 border',
  {
    variants: {
      variant: {
        default: 'bg-white/6 text-[#94a3b8] border-white/9',
        live: 'bg-green-500/15 text-green-400 border-green-500/25',
        waiting: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
        ended: 'bg-white/6 text-[#475569] border-white/9',
        purple: 'bg-purple-500/18 text-[#a855f7] border-purple-500/30',
        destructive: 'bg-red-500/15 text-red-400 border-red-500/25',
      },
    },
    defaultVariants: { variant: 'default' },
  }
)

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
