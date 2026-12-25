import { requirePageElement } from '../element/require.ts'

export function watchPageCover(): undefined {
  const cover = requirePageElement('#cover-page', HTMLElement)
  cover.addEventListener('click', () => {
    cover.classList.add('hidden')
  })
}
