export function chunkArray<T>(items: T[], size: number): T[][] {
  const normalizedSize = Math.max(1, Math.floor(size));
  const batches: T[][] = [];

  for (let index = 0; index < items.length; index += normalizedSize) {
    batches.push(items.slice(index, index + normalizedSize));
  }

  return batches;
}
