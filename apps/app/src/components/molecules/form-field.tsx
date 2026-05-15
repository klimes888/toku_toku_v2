import * as React from 'react'

export type FormFieldProps = {
  label: string
  hint?: string
  error?: string
  htmlFor: string
  children: React.ReactNode
  rightSlot?: React.ReactNode
}

export function FormField({
  label,
  hint,
  error,
  htmlFor,
  children,
  rightSlot,
}: FormFieldProps) {
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-sm font-semibold text-foreground">
          {label}
        </label>
        {rightSlot ? (
          <div className="text-xs text-muted-foreground">{rightSlot}</div>
        ) : null}
      </div>
      {children}
      {error ? (
        <p className="text-xs leading-5 text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs leading-5 text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

