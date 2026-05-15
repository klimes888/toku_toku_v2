import * as React from 'react'

type ButtonVariant = 'primary' | 'outline' | 'ghost'
type ButtonSize = 'md' | 'sm'

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
}

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60'

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground shadow-lg shadow-black/10 hover:brightness-[1.02] active:brightness-[0.98]',
  outline:
    'border border-border bg-transparent text-foreground hover:bg-card active:bg-muted',
  ghost: 'bg-transparent text-foreground hover:bg-muted active:bg-muted',
}

const sizes: Record<ButtonSize, string> = {
  md: 'h-12 px-5',
  sm: 'h-10 px-4 text-[0.8125rem]',
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const classes = [base, variants[variant], sizes[size], className]
      .filter(Boolean)
      .join(' ')
    return <button ref={ref} type={type} className={classes} {...props} />
  },
)

Button.displayName = 'Button'

