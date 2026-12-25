import type { ColorEditorOption } from '../webviewRender/option.ts'

export type ColorBranchesContent = Omit<
  ColorEditorOption,
  'cspSource' | 'logoSource' | 'scriptSource' | 'styleSource'
>
