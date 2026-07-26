/** @type {import('stylelint').Config} */
export default {
  extends: ['stylelint-config-standard'],
  plugins: ['stylelint-order'],
  overrides: [
    {
      files: ['public/style/services/settings.css'],
      // Deliberately empty stub (see CLAUDE.md), not an accidental blank file.
      rules: {
        'no-empty-source': null,
      },
    },
  ],
  rules: {
    // Alphabetical property order within each selector (CLAUDE.md CSS
    // Conventions). @keyframes percentage-step order is a separate axis
    // (selector order, not property order) that this rule doesn't touch.
    'order/properties-alphabetical-order': true,

    // Bans hex colors in favor of oklch() (CLAUDE.md CSS Conventions).
    'color-no-hex': true,
    // Zero-unit values drop the unit, angles excepted (CLAUDE.md CSS Conventions).
    'length-zero-no-unit': true,
    // No arbitrary literal z-index integers — go through the
    // --z-index--max/--z-index--min pair instead, via var()/calc()
    // (CLAUDE.md CSS Conventions).
    'declaration-property-value-disallowed-list': {
      'z-index': [/^-?\d+$/],
    },
    // No shorthand properties — fully unfold into constituent longhands
    // (CLAUDE.md CSS Conventions). border-radius is deliberately excluded:
    // all 4 corners here are always conceptually identical, never
    // independently varied, so collapsing to one value loses no real
    // information — closer to a coupled-value custom property than a real
    // shorthand violation. border-color/border-style/border-width are also
    // excluded — each addresses one single concern across sides, not a
    // bundle of independent properties, so unlike `border` itself there's
    // nothing further to unfold them into.
    'property-disallowed-list': [
      'animation',
      'background',
      'border',
      'flex',
      'font',
      'gap',
      'grid',
      'list-style',
      'margin',
      'outline',
      'padding',
      'transition',
    ],

    // Opposite of the project's no-shorthand convention (CLAUDE.md CSS
    // Conventions) — this rule wants shorthands collapsed, we want them
    // unfolded into longhands.
    'declaration-block-no-redundant-longhand-properties': null,
    // Blank-line-before-rule/comment/declaration: every stylesheet here is
    // written compact with zero blank lines between adjacent rules —
    // a deliberate existing style, not an oversight.
    'comment-empty-line-before': null,
    'declaration-empty-line-before': null,
    'rule-empty-line-before': null,
    // Flags our own deliberate double-hyphen custom-property convention
    // (--z-index--max, --padding-left--base) and VS Code's own injected
    // variable names (--vscode-textLink-activeForeground), neither of
    // which are ours to rename to strict kebab-case.
    'custom-property-pattern': null,
    // The project writes alpha fractionally (/ 1, / 0.5, / 0), matching
    // the plain `opacity` property's convention elsewhere in these same
    // files — not the percentage notation this rule wants.
    'alpha-value-notation': null,
  },
}
