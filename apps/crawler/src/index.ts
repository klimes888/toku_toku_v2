import { tenantWhere, withTenant } from '@repo/database'
import type { ReviewDTO } from '@repo/types'

const reviewSeed: ReviewDTO = withTenant('tenant_tokyo', {
  id: 'review-shibuya-001',
  storeId: 'store-shibuya',
  authorName: 'Crawler Seed',
  rating: 5,
  body: 'Initial Google Maps review payload.',
})

function startWorker() {
  console.log('[crawler] worker booted')
  console.log('[crawler] supported jobs: google-maps, reviews, popular-times')
  console.log('[crawler] tenant filter example:', JSON.stringify(tenantWhere('tenant_tokyo')))
  console.log('[crawler] seed payload:', JSON.stringify(reviewSeed))
}

startWorker()
