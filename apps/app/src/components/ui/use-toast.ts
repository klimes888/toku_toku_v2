'use client'

import * as React from 'react'
import { toast as sonnerToast } from 'sonner'

type ToastFn = typeof sonnerToast

type UseToastReturn = {
  toast: ToastFn
  dismiss: ToastFn['dismiss']
}

export function useToast(): UseToastReturn {
  return React.useMemo(
    () => ({
      toast: sonnerToast,
      dismiss: sonnerToast.dismiss,
    }),
    []
  )
}
