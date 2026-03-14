import type { ReactNode } from 'react'
import config from '@payload-config'
import { RootLayout, handleServerFunctions } from '@payloadcms/next/layouts'
import { importMap } from './admin/importMap'

export default function PayloadLayout({
  children,
}: {
  children: ReactNode
}) {
  return RootLayout({
    children,
    config,
    importMap,
    serverFunction: handleServerFunctions,
  })
}
