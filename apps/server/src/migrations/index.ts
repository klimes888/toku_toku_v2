import { parseRangeAverageFromText } from './calculatePrice'

function parseRangeAverageFromText(text: string): number | null {
  const numbers = text.match(/\d+/g)?.map(Number) ?? []

  if (numbers.length === 0) return null

  const first = numbers[0]
  if (first == null) return null

  if (numbers.length === 1) return first

  const second = numbers[1]
  if (second == null) return first

  return Math.round((first + second) / 2)
}