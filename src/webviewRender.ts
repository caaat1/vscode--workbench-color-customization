// Stable public entry point — the real implementation lives in
// ./webviewRender/, split by concern. See colorData.ts's own header for why
// a barrel file rather than a bare folder.
export * from './webviewRender/branches.js'
export * from './webviewRender/leaves.js'
