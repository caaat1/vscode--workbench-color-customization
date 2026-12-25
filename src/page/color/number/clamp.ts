export function clampPageColorNumber(value: number, max: number): number {
  return Math.min(max, Math.max(0, value))
}
