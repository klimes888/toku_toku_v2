import { ExtendCollectType } from '@/collections/shared'

export const ProfileThumbnails: ExtendCollectType = {
    slug: 'profile-thumbnails',
    //   access: {
    //     admin: ({ req }) => isSuperAdmin(req.user) || canLoginToAdmin(req.user),
    //     read: () => true,
    //     create: authenticated,
    //     update: authenticated,
    //     delete: authenticated,
    //   },
    admin: {
        useAsTitle: 'id',
        group: 'System',
        groupBy: true,
    },
    fields: [
        {
            name: 'profile',
            label: 'Profile',
            type: 'relationship',
            relationTo: 'profiles',
            required: true,
            unique: true,
        },
    ],
    upload: {
        disableLocalStorage: true,
        adminThumbnail: 'thumbnail',
        focalPoint: true,
        imageSizes: [
            {
                name: 'thumbnail',
                width: 300,
            },
            {
                name: 'square',
                width: 500,
                height: 500,
            },
            {
                name: 'small',
                width: 600,
            },
            {
                name: 'medium',
                width: 900,
            },
            {
                name: 'large',
                width: 1400,
            },
            {
                name: 'xlarge',
                width: 1920,
            },
            {
                name: 'og',
                width: 1200,
                height: 630,
                crop: 'center',
            },
        ],
    },
}
