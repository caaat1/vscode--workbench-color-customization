import { format } from 'node:util'

export function readErrorText(error: unknown): string {
  if (Error.isError(error)) {
    return error.message
  }
  return format('%s', error)
}
