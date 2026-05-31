import { getStores } from '@/actions/main.actions'
import { DiscoveryPageClient } from '@/components/organisms/discovery-page-client'

export const dynamic = 'force-dynamic'

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined

  const sortRaw = resolvedSearchParams?.sort
  const sort = typeof sortRaw === 'string' ? sortRaw : '-createdAt'
  const initialData = await getStores(1, 20, sort)

  return <DiscoveryPageClient initialData={initialData} />
}
