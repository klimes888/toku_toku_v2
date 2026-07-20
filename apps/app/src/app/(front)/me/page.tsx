import { redirect } from 'next/navigation'

import { getMeAction } from '@/actions/auth.actions'
import { ProfilePageClient } from '@/components/organisms/profile-page-client'

export default async function MePage() {
  const me = await getMeAction()
  if (!me.ok) redirect('/login')

  return <ProfilePageClient />
}
