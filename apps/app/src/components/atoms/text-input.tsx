import * as React from 'react'

export type TextInputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean
}

export const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(
  ({ className, invalid, type = 'text', ...props }, ref) => {
    const classes = [
      'h-12 w-full rounded-2xl border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground shadow-sm',
      'border-input focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring',
      invalid ? 'border-destructive focus-visible:ring-destructive/20' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ')

    return <input ref={ref} type={type} className={classes} {...props} />
  },
)

TextInput.displayName = 'TextInput'

