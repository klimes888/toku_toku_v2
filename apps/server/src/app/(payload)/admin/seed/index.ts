import type { Payload, PayloadRequest } from 'payload'

export const seedData = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}) => {
  try {
    void payload
    void req
  } catch (error) {
    throw error
  }
}
