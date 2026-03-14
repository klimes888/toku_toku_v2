import config from '@payload-config'
import { RootPage, generatePageMetadata } from '@payloadcms/next/views'
import { importMap } from '../importMap'

type PageProps = {
  params: Promise<{
    segments: string[]
  }>
  searchParams: Promise<Record<string, string | string[]>>
}

export async function generateMetadata(args: PageProps) {
  return generatePageMetadata({
    config,
    params: args.params,
    searchParams: args.searchParams,
  })
}

export default async function AdminPage(args: PageProps) {
  return RootPage({
    config,
    importMap,
    params: args.params,
    searchParams: args.searchParams,
  })
}
