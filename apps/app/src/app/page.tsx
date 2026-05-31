import { getStores } from '@/actions/main.actions'
import { DiscoveryPageClient } from '@/components/organisms/discovery-page-client'

export const dynamic = 'force-dynamic'

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>
}) {
  const sortRaw = searchParams?.sort
  const sort = typeof sortRaw === 'string' ? sortRaw : '-createdAt'
  const initialData = await getStores(1, 20, sort)

  return <DiscoveryPageClient initialData={initialData} />
}
