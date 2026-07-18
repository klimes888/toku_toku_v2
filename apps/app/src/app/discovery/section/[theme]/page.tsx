import { notFound } from 'next/navigation'

import {
  isDiscoverySectionTheme,
  type DiscoverySectionTheme,
} from '@/lib/discovery-section'
import { DiscoverySectionPageClient } from '@/components/organisms/discovery-section-page-client'

export default async function DiscoverySectionPage({
  params,
}: {
  params: Promise<{ theme: string }>
}) {
  const { theme } = await params

  if (!isDiscoverySectionTheme(theme)) {
    notFound()
  }

  return <DiscoverySectionPageClient theme={theme as DiscoverySectionTheme} />
}
