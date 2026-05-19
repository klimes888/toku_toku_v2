'use client'

import { useEffect, useState } from 'react'

export function useIsMobile(breakpointPx = 768) {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const update = () => setIsMobile(window.innerWidth < breakpointPx)
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [breakpointPx])

  return isMobile
}

