import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-sm font-semibold transition-all duration-150 disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7c3aed] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07070f] cursor-pointer select-none',
  {
    variants: {
      variant: {
        default: 'bg-[#7c3aed] text-white hover:bg-[#6d28d9] active:scale-[0.97]',
        secondary: 'bg-white/7 text-[#f1f5f9] border border-white/14 hover:bg-white/10 active:scale-[0.97]',
        ghost: 'text-[#94a3b8] border border-white/9 hover:bg-white/4 hover:text-[#f1f5f9] active:scale-[0.97]',
        destructive: 'bg-red-500/15 text-red-400 border border-red-500/25 hover:bg-red-500/25 active:scale-[0.97]',
        outline: 'border border-white/14 bg-transparent hover:bg-white/5 hover:text-[#f1f5f9] active:scale-[0.97]',
        link: 'text-[#a855f7] underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        default: 'h-10 px-4 py-2 rounded-xl',
        sm: 'h-8 px-3 text-xs rounded-lg',
        lg: 'h-12 px-6 text-[15px] rounded-2xl',
        icon: 'h-10 w-10 rounded-xl',
        'icon-sm': 'h-8 w-8 rounded-lg',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
)

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props}
    />
  )
)
Button.displayName = 'Button'

export { Button, buttonVariants }
