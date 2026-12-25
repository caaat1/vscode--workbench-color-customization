import {
  type BuildOptions as BundleOption,
  type Message,
  type Plugin,
  context,
} from 'esbuild'

import { bundleMessage } from './message.ts'

const isProduction = process.argv.includes('--production')
const isWatching = process.argv.includes('--watch')

type Problem = Readonly<Pick<Message, 'text'>> &
  Readonly<{ location: Readonly<Message['location']> }>

function writeProblem({ location, text }: Problem): undefined {
  process.stderr.write(bundleMessage.problem(text))
  const place = location ?? undefined
  if (place !== undefined) {
    process.stderr.write(bundleMessage.place(place))
  }
}

const reporter: Plugin = {
  name: 'reporter',
  setup: (build) => {
    build.onStart(() => {
      process.stdout.write(bundleMessage.started)
    })
    build.onEnd(({ errors: problemList }) => {
      for (const problem of problemList) {
        writeProblem(problem)
      }
      process.stdout.write(bundleMessage.finished)
    })
  },
}

const shared: BundleOption = {
  bundle: true,
  logLevel: 'silent',
  minify: isProduction,
  plugins: [reporter],
  sourcemap: !isProduction,
  sourcesContent: false,
}

const extension: BundleOption = {
  ...shared,
  entryPoints: ['src/extension.ts'],
  external: ['vscode'],
  format: 'cjs',
  mainFields: ['module', 'main'],
  outfile: 'out/extension.cjs',
  platform: 'node',
}

const page: BundleOption = {
  ...shared,
  entryPoints: ['src/page/script.ts'],
  format: 'iife',
  outfile: 'out/page/script.js',
  platform: 'browser',
  target: 'es2024',
}

await Promise.all(
  [extension, page].map(async (option) => {
    const bundler = await context(option)
    if (isWatching) {
      await bundler.watch()
    } else {
      await bundler.rebuild()
      await bundler.dispose()
    }
  })
)
