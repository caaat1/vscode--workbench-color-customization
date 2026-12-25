import { requirePageElement } from '../element/require.ts'

export function liftPageVeilOnceLoaded(): undefined {
  document.addEventListener('DOMContentLoaded', () => {
    requirePageElement('#loading-veil', HTMLElement).classList.add('hidden')
  })
}
