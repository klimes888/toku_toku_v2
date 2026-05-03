import { ExtendCollectType } from '@/collections/shared'
import type { CollectionBeforeValidateHook } from 'payload'

const assignImagePrefix: CollectionBeforeValidateHook = ({ data }) => {
    if (!data || typeof data !== 'object') {
        return data
    }

    const relationTo =
        data.target &&
        typeof data.target === 'object' &&
        'relationTo' in data.target &&
        typeof data.target.relationTo === 'string'
            ? data.target.relationTo
            : null

    const type =
        typeof data.type === 'string'
            ? data.type
            : null

    const parts = [relationTo, type].filter((value): value is string => Boolean(value))
    data.prefix = parts.length > 0 ? parts.join('/') : 'images'

    return data
}

export const Images: ExtendCollectType = {
    slug: 'images',
    admin: {
        useAsTitle: 'id',
        group: 'System',
        groupBy: true,
        defaultColumns: [
            'source',
            'type',
            'createdAt',
            'updatedAt',
        ],
    },
    hooks: {
        beforeValidate: [assignImagePrefix],
    },
    fields: [
        {
            name: 'target',
            label: 'Target',
            type: 'relationship',
            relationTo: ['stores', 'reviews', 'profiles', 'menus', 'seats'],
            required: true,
        },
        {
            name: 'type',
            type: 'select',
            required: true,
            options: [
                { label: 'Thumbnail', value: 'thumbnail' },
                { label: 'Gallery', value: 'gallery' },
                { label: 'Review', value: 'review' },
                { label: 'Menu', value: 'menu' },
                { label: 'Profile', value: 'profile' },
                { label: 'Seats', value: 'seats' },
            ],
        },
        {
            name: 'order',
            type: 'number',
            defaultValue: 0,
        },
        {
            name: 'caption',
            type: 'json',
            defaultValue: {
                en: '',
                ja: '',
                ko: '',
            },
        },
        // origin source
        {
            name: 'source',
            type: 'text',
        },
        // upload type
        {
            name: 'source_type',
            type: 'select',
            options: [
                { label: 'Crawler', value: 'crawler' },
                { label: 'User', value: 'user' },
                { label: 'Admin', value: 'admin' },
            ],
        },
        {
            name: 'is_tumbnail',
            type: 'checkbox',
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
                name: 'small',
                width: 600,
            },
            {
                name: 'large',
                width: 1200,
            },
            {
                name: 'xlarge',
                width: 1920,
            },
        ],
    },
}
