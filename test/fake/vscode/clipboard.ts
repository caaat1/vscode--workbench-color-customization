import { FakeState } from './state.ts'

async function readText(): Promise<string> {
  await Promise.resolve()
  return FakeState.current.clipboard
}

async function writeText(text: string): Promise<undefined> {
  await Promise.resolve()
  FakeState.current.clipboard = text
}

export { readText, writeText }
