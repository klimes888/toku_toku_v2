import { createLocalReq, getPayload } from 'payload'
import config from '@payload-config'
import { headers } from 'next/headers'
import { seedData } from '.'


export async function POST(): Promise<Response> {

  const payload = await getPayload({ config })
  const requestHeaders = await headers()

  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return new Response('Action forbidden.', { status: 403 })
  }

  try {
    const payloadReq = await createLocalReq({ user }, payload)

    seedData({ payload, req: payloadReq })
      .then(() => {
        payload.logger.info('Seed data completed successfully')
      })
      .catch((e) => {
        payload.logger.error({ err: e, message: 'Error seeding data' })
      })

    return Response.json({ success: true })
  } catch (e) {
    payload.logger.error({ err: e, message: 'Error seeding data' })
    return new Response('Error seeding data.', { status: 500 })
  }
}
