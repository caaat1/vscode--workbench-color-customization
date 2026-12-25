import { isWebviewMessage } from '../../webviewMessage.ts'
import { listPageElement } from '../element/list.ts'
import type { PagePost } from '../post.ts'

export function watchPageCommand(
  post: PagePost,
  finish: () => undefined
): undefined {
  for (const trigger of listPageElement('[data-command]', HTMLElement)) {
    trigger.addEventListener('click', () => {
      const message = { command: trigger.dataset['command'] }
      if (isWebviewMessage(message)) {
        post(message)
      }
      finish()
    })
  }
}
