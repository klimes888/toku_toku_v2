import {
  buildS3ObjectKey,
  buildS3ObjectUrl,
  getS3StorageConfig,
} from '@/lib/storage'
import type { Image } from '@/payload-types'
import type { UIFieldServerComponent } from 'payload'

type ImageDoc = Pick<Image, 'filename' | 'id' | 'prefix' | 'url'>

const previewStyles = {
  frame: {
    alignItems: 'center',
    background: 'var(--theme-elevation-50)',
    border: '1px solid var(--theme-elevation-150)',
    borderRadius: '8px',
    display: 'flex',
    justifyContent: 'center',
    minHeight: '180px',
    overflow: 'hidden',
    padding: '0.75rem',
  },
  image: {
    borderRadius: '6px',
    display: 'block',
    height: 'auto',
    maxHeight: '240px',
    maxWidth: '100%',
    objectFit: 'contain' as const,
  },
  key: {
    color: 'var(--theme-elevation-600)',
    fontFamily: 'var(--font-mono, monospace)',
    fontSize: '0.75rem',
    lineHeight: 1.5,
    marginTop: '0.5rem',
    wordBreak: 'break-all' as const,
  },
  label: {
    color: 'var(--theme-elevation-700)',
    fontSize: '0.875rem',
    fontWeight: 600,
    marginBottom: '0.5rem',
  },
  muted: {
    color: 'var(--theme-elevation-500)',
    fontSize: '0.875rem',
  },
  wrapper: {
    marginBottom: 'var(--base)',
  },
}

function getFirstRelationshipId(value: unknown): number | string | null {
  if (!Array.isArray(value) || value.length === 0) {
    return null
  }

  const first = value[0]
  if (typeof first === 'number' || typeof first === 'string') {
    return first
  }

  if (first && typeof first === 'object' && 'id' in first) {
    const id = first.id
    if (typeof id === 'number' || typeof id === 'string') {
      return id
    }
  }

  return null
}

function toImageUrl(image: ImageDoc): { key: string; url: string } | null {
  const key = image.filename
    ? buildS3ObjectKey({
        filename: image.filename,
        prefix: image.prefix,
      })
    : image.url ?? null

  if (!key) {
    return null
  }

  if (/^(https?:|data:|blob:)/.test(key) || key.startsWith('//')) {
    return { key, url: key }
  }

  try {
    const config = getS3StorageConfig()
    return {
      key,
      url: buildS3ObjectUrl(config, key) ?? image.url ?? key,
    }
  } catch {
    return image.url ? { key, url: image.url } : null
  }
}

const StoreThumbnailPreview: UIFieldServerComponent = async ({
  data,
  payload,
  req,
}) => {
  const imageId = getFirstRelationshipId(data?.thumbnail)

  if (imageId == null) {
    return (
      <div style={previewStyles.wrapper}>
        <div style={previewStyles.label}>Thumbnail Preview</div>
        <div style={previewStyles.frame}>
          <div style={previewStyles.muted}>썸네일이 연결되지 않았습니다.</div>
        </div>
      </div>
    )
  }

  const image = (await payload.findByID({
    collection: 'images',
    id: imageId,
    depth: 0,
    overrideAccess: true,
    req,
  })) as ImageDoc

  const preview = toImageUrl(image)

  if (!preview) {
    return (
      <div style={previewStyles.wrapper}>
        <div style={previewStyles.label}>Thumbnail Preview</div>
        <div style={previewStyles.frame}>
          <div style={previewStyles.muted}>
            이미지 URL 또는 파일명을 찾을 수 없습니다.
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={previewStyles.wrapper}>
      <div style={previewStyles.label}>Thumbnail Preview</div>
      <div style={previewStyles.frame}>
        <img
          alt={`Store thumbnail ${image.id}`}
          src={preview.url}
          style={previewStyles.image}
        />
      </div>
      {/* <div style={previewStyles.key}>{preview.key}</div> */}
    </div>
  )
}

export default StoreThumbnailPreview
