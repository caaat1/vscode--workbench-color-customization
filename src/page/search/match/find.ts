export type PageSearchMatch = Readonly<{
  after: string
  before: string
  match: string
}>

export function findPageSearchMatch(
  text: string,
  query: string
): PageSearchMatch | undefined {
  const start = text.toLowerCase().indexOf(query)
  if (query === '' || start === -1) {
    return undefined
  }
  const end = start + query.length
  return {
    after: text.slice(end),
    before: text.slice(0, start),
    match: text.slice(start, end),
  }
}
