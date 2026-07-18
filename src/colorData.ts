// Stable public entry point — the real implementation lives in ./colorData/,
// split by concern. A folder alone can't satisfy `moduleResolution: nodenext`
// without every consumer writing './colorData/index.js'; this file re-exports
// so existing `from './colorData.js'` imports keep working unchanged.
export * from './colorData/branches.js'
export * from './colorData/registry.js'
export * from './colorData/settings.js'
export * from './colorData/store.js'
