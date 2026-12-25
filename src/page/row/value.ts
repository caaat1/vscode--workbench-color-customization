export type PageRowValue =
  | Readonly<{ hex: string; kind: 'set' }>
  | Readonly<{ kind: 'default' | 'invalid' | 'unset' }>
