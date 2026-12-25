type PageColorAlphaCut = Readonly<{
  alpha: string | undefined
  channel: readonly string[]
}>

function listChannel(text: string): readonly string[] {
  return text.split(',').flatMap((each) => each.trim().split(/\s+/v))
}

export function cutPageColorAlpha(
  body: string,
  channelCount: number
): PageColorAlphaCut {
  const cut = Math.max(body.lastIndexOf(','), body.lastIndexOf('/'))
  const channel = listChannel(body.slice(0, Math.max(cut, 0)))
  if (channel.length === channelCount) {
    return { alpha: body.slice(cut + 1).trim(), channel }
  }
  return { alpha: undefined, channel: listChannel(body) }
}
