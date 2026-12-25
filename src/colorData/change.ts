export interface ColorChange {
  readonly previous: unknown
  readonly next: unknown
}

export interface ColorEdit {
  readonly key: string
  readonly value: unknown
}

function toValueMap(source: unknown): Map<string, unknown> {
  return new Map(
    typeof source === 'object' && source !== null ? Object.entries(source) : []
  )
}

export function listColorEdits({ previous, next }: ColorChange): ColorEdit[] {
  const before = toValueMap(previous)
  const after = toValueMap(next)
  const removed = [...before.keys()]
    .filter((key): boolean => !after.has(key))
    .map((key): ColorEdit => ({ key, value: undefined }))
  const written = [...after]
    .filter(
      ([key, value]): boolean =>
        JSON.stringify(before.get(key)) !== JSON.stringify(value)
    )
    .map(([key, value]): ColorEdit => ({ key, value }))
  return [...removed, ...written]
}
