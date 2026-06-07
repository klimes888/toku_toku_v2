import { notFound } from 'next/navigation'

import { getStoreById } from '@/actions/store.actions'
import { StoreDetailPageClient } from '@/components/organisms/store-detail-page-client'

interface StoreProps {
  params: Promise<{
    id: string
  }>
}

export default async function StoreDetailPage({ params }: StoreProps) {
  const { id } = await params
  const store = await getStoreById(id)

  if (!store) {
    notFound()
  }

  return <StoreDetailPageClient store={store} />
}
