export function compareText(left: string, right: string): number {
  if (left < right) {
    return -1
  }
  return Number(left > right)
}
