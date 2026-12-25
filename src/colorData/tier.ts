import type { LeafColor } from './leaf.ts'

type TierBranch = Readonly<{
  hasNonStandard: boolean
  hint?: string
  isSet: boolean
  segment: string
}>

type TierContents = Readonly<{
  branchList: readonly TierBranch[]
  leafList: readonly LeafColor[]
}>

export type { TierBranch, TierContents }
