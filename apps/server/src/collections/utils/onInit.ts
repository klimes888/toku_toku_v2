import { Payload } from "payload"

const SUPER_ADMIN_TENANT_ID = 'system'
const SUPER_ADMIN_USERNAME = 'super-admin'
const SUPER_ADMIN_PASSWORD = 'password'


export default async function onInit(payload: Payload) {
    const existingTenant = await payload.find({
        collection: 'tenants',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        pagination: false,
        where: {
            tenant_id: {
                equals: SUPER_ADMIN_TENANT_ID,
            },
        },
    })

    if (existingTenant.docs.length === 0) {
        await payload.create({
            collection: 'tenants',
            data: {
                tenant_id: SUPER_ADMIN_TENANT_ID,
                slug: SUPER_ADMIN_TENANT_ID,
            },
            overrideAccess: true,
        })
    }

    const existingSuperAdmin = await payload.find({
        collection: 'users',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        pagination: false,
        where: {
            username: {
                equals: SUPER_ADMIN_USERNAME,
            },
        },
    })

    if (existingSuperAdmin.docs.length === 0) {
        await payload.create({
            collection: 'users',
            data: {
                tenant_id: SUPER_ADMIN_TENANT_ID,
                username: SUPER_ADMIN_USERNAME,
                password: SUPER_ADMIN_PASSWORD,
            },
            overrideAccess: true,
        })

        payload.logger.info(
            `Seeded initial super admin: username=${SUPER_ADMIN_USERNAME}, password=${SUPER_ADMIN_PASSWORD}`,
        )
    }
}