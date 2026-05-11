import type { FieldAccess } from 'payload'
import { isSystemOperator } from './roles'

export const featureStoreInternalFieldAccess: FieldAccess = async ({ req }) =>
  isSystemOperator(req)
