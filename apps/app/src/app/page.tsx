import { getStores } from '@/actions/main.actions'
import { DiscoveryPageClient } from '@/components/organisms/discovery-page-client'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const initialData = await getStores(1, 20)

  return <DiscoveryPageClient initialData={initialData} />
}
