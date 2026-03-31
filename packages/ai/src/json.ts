export function extractJsonBlock(value: string): string {
  const fencedMatch = value.match(/```json\s*([\s\S]*?)```/i) ?? value.match(/```\s*([\s\S]*?)```/i)

  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim()
  }

  const objectStart = value.indexOf('{')
  const objectEnd = value.lastIndexOf('}')

  if (objectStart !== -1 && objectEnd !== -1 && objectEnd > objectStart) {
    return value.slice(objectStart, objectEnd + 1)
  }

  throw new Error('Failed to locate JSON object in model response')
}

export function parseJsonObject<T>(value: string): T {
  return JSON.parse(extractJsonBlock(value)) as T
}
