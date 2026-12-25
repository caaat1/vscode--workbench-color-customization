type ProblemPlace = Readonly<{ column: number; file: string; line: number }>

export const bundleMessage = {
  finished: '[watch] build finished\n',
  place: ({ column, file, line }: ProblemPlace): string =>
    `    ${file}:${String(line)}:${String(column)}:\n`,
  problem: (text: string): string => `✘ [ERROR] ${text}\n`,
  started: '[watch] build started\n',
}
