export function plural(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count) % 100
  const digit = abs % 10
  if (abs > 10 && abs < 20) return many
  if (digit === 1) return one
  if (digit >= 2 && digit <= 4) return few
  return many
}

export function toggleIn<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export function uid(): string {
  return crypto.randomUUID()
}
