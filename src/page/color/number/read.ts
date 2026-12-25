const pattern = /^[\d.]*\d$/v

export function readPageColorNumber(
  text: string,
  unit: '%' | '' | 'deg'
): number | undefined {
  const digit = text.slice(0, text.length - unit.length)
  const value = Number(digit)
  if (
    text.toLowerCase().endsWith(unit) &&
    pattern.test(digit) &&
    !Number.isNaN(value)
  ) {
    return value
  }
  return undefined
}
