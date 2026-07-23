// Hand-curated notes for branch names likely to confuse on their own —
// deliberately not part of media/colorRegistry.json: that file is
// periodically regenerated wholesale from a fresh VS Code install scan
// (see the registry-mining skill), and anything living inside it would be
// silently lost the next time that happens. Keyed by a branch's full
// dotted path (not just its own last segment), so a hint never bleeds
// onto an unrelated branch elsewhere in the tree that happens to share a
// segment name at a different depth.
export const BRANCH_HINTS: Record<string, string> = {
  walkThrough:
    'Distinct from "walkthrough" (all lowercase) — that one is the walkthrough step UI\'s own heading color. This camelCase branch is the Interactive Playground\'s embedded editor background. Both real VS Code color IDs, not a typo.',
  walkthrough:
    'Distinct from "walkThrough" (camelCase) — that one is the Interactive Playground\'s embedded editor background. This all-lowercase branch is the walkthrough step UI\'s own heading color. Both real VS Code color IDs, not a typo.',
}
