const pattern = /^default$/iv

export function isDefaultColorValue(value: string): boolean {
  return pattern.test(value)
}
