import { CollectionBeforeChangeHook } from 'payload'

const parsePriceNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value

  if (typeof value !== 'string') return null

  const normalized = value.replace(/[^\d.]/g, '')
  if (!normalized) return null

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

const parseRangeAverageFromText = (value: unknown): number | null => {
  if (typeof value !== 'string') return null

  const matches = value.match(/\d[\d,]*/g)
  if (!matches || matches.length === 0) return null

  const numbers = matches
    .map((part) => Number(part.replace(/,/g, '')))
    .filter((num) => Number.isFinite(num))

  if (numbers.length === 0) return null

  const first = numbers[0]
  if (first == null) return null

  if (numbers.length === 1) return first

  const second = numbers[1]
  if (second == null) return first

  return Math.round((first + second) / 2)
}

type PriceRangeLike = {
  avg_price?: unknown
  average_price?: unknown
  value?: unknown
  price?: unknown
  amount?: unknown
  min_price?: unknown
  min?: unknown
  price_min?: unknown
  max_price?: unknown
  max?: unknown
  price_max?: unknown
  label?: unknown
  title?: unknown
  name?: unknown
  range?: unknown
  descript?: unknown
}

const getPricePointFromRangeDoc = (doc: PriceRangeLike): number | null => {
  const directCandidates = [
    doc.avg_price,
    doc.average_price,
    doc.value,
    doc.price,
    doc.amount,
  ]

  for (const candidate of directCandidates) {
    const parsed = parsePriceNumber(candidate)
    if (parsed != null) return parsed
  }

  const minCandidates = [doc.min_price, doc.min, doc.price_min]
  const maxCandidates = [doc.max_price, doc.max, doc.price_max]

  let min: number | null = null
  let max: number | null = null

  for (const candidate of minCandidates) {
    const parsed = parsePriceNumber(candidate)
    if (parsed != null) {
      min = parsed
      break
    }
  }

  for (const candidate of maxCandidates) {
    const parsed = parsePriceNumber(candidate)
    if (parsed != null) {
      max = parsed
      break
    }
  }

  if (min != null && max != null) {
    return Math.round((min + max) / 2)
  }

  const textCandidates = [
    doc.label,
    doc.title,
    doc.name,
    doc.range,
    doc.descript,
  ]

  for (const candidate of textCandidates) {
    const parsed = parseRangeAverageFromText(candidate)
    if (parsed != null) return parsed
  }

  return null
}

export const calculateAvgPriceFromRangesHook: CollectionBeforeChangeHook =
  async ({ data, req }) => {
    const relationIds = Array.isArray(data?.store_price_range)
      ? data.store_price_range
      : []

    if (relationIds.length === 0) {
      data.avg_price = null
      return data
    }

    const docs = await Promise.all(
      relationIds.map(async (item) => {
        const id =
          typeof item === 'string' || typeof item === 'number'
            ? item
            : item && typeof item === 'object' && 'id' in item
              ? item.id
              : null

        if (!id) return null

        try {
          return await req.payload.findByID({
            collection: 'store_price_range',
            id: String(id),
            depth: 0,
          })
        } catch {
          return null
        }
      }),
    )

    const values = docs
      .filter((doc): doc is NonNullable<(typeof docs)[number]> => doc != null)
      .map((doc) => getPricePointFromRangeDoc(doc as PriceRangeLike))
      .filter((value): value is number => value != null)

    if (values.length === 0) {
      data.avg_price = null
      return data
    }

    data.avg_price = Math.round(
      values.reduce((sum, value) => sum + value, 0) / values.length,
    )

    return data
  }
