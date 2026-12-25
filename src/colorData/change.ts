import { readRecord } from '../record/read.ts'

type ColorChange = Readonly<{
  next: unknown
  previous: unknown
}>

type ColorEdit = Readonly<{
  key: string
  value: unknown
}>

function listColorEdits({ next, previous }: ColorChange): readonly ColorEdit[] {
  const before = new Map(Object.entries(readRecord(previous)))
  const after = new Map(Object.entries(readRecord(next)))
  const removed = [...before]
    .filter(([key]) => !after.has(key))
    .map(([key]) => ({ key, value: undefined }))
  const written = [...after]
    .filter(
      ([key, value]) =>
        JSON.stringify(before.get(key)) !== JSON.stringify(value)
    )
    .map(([key, value]) => ({ key, value }))
  return [...removed, ...written]
}

export { listColorEdits }
export type { ColorChange, ColorEdit }
