import { compareText } from '../../../text/compare.ts'

function readStem(segment: string): string {
  return /^[\da-z]+/v.exec(segment)?.at(0) ?? segment
}

function writePreview(stem: string, segment: readonly string[]): string {
  if (segment.length === 1 && segment.includes(stem)) {
    return stem
  }
  return `${stem}…`
}

export function readBranchPreview(
  segment: readonly string[],
  letter: string
): string | undefined {
  const preview = [...Map.groupBy(segment, readStem)]
    .filter(([stem]) => stem.at(0)?.toUpperCase() === letter)
    .map(([stem, group]) => writePreview(stem, group))
    .toSorted(compareText)
  if (preview.length === 0) {
    return undefined
  }
  return preview.join(', ')
}
