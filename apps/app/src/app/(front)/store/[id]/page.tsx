import { notFound } from 'next/navigation'

import { getStoreById } from '@/actions/store.actions'
import { StoreDetailPageClient } from '@/components/organisms/store-detail-page-client'

export default async function StoreDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const { id } = params
  const store = await getStoreById(id)

  if (!store) {
    notFound()
  }

  return <StoreDetailPageClient store={store} />
}
