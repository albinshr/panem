import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// src/data/api.ts is the only application consumer of this asset.
/** @returns {import('vite').Plugin} */
export function archiveData() {
  const id = 'virtual:archive-url'
  const devPath = '/__archive/data.json'
  let root, isBuild
  const read = (watch) => {
    const out = {}
    for (const type of ['districts', 'games', 'people']) {
      const dir = resolve(root, 'src/data', type)
      out[type] = readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => {
        const path = join(dir, f)
        watch?.(path)
        return JSON.parse(readFileSync(path, 'utf8'))
      })
    }
    return JSON.stringify(out)
  }
  return {
    name: 'archive-data',
    configResolved(config) { root = config.root; isBuild = config.command === 'build' },
    configureServer(server) {
      server.middlewares.use(devPath, (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.end(read())
      })
    },
    resolveId: s => s === id ? '\0' + id : undefined,
    load(s) {
      if (s !== '\0' + id) return
      if (!isBuild) return `export default ${JSON.stringify(devPath)}`
      const ref = this.emitFile({ type: 'asset', name: 'archive.json', source: read(path => this.addWatchFile(path)) })
      return `export default import.meta.ROLLUP_FILE_URL_${ref}`
    },
  }
}
