import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Bundles src/data/{districts,games,people}/*.json into one hashed JSON asset for
// the client, so the dataset is fetched (and cached immutably) instead of being
// inlined into the main JS chunk. Only src/data/api.ts imports this module.
// Validation happens at build time in scripts/validate.ts.
/** @returns {import('vite').Plugin} */
export function archiveData() {
  const id = 'virtual:archive-url'
  const read = () => {
    /** @type {Record<string, unknown[]>} */
    const out = {}
    for (const type of ['districts', 'games', 'people']) {
      const dir = join('src/data', type)
      out[type] = readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
    }
    return JSON.stringify(out)
  }
  let isBuild = false
  return {
    name: 'archive-data',
    configResolved(c) {
      isBuild = c.command === 'build'
    },
    resolveId: (s) => (s === id ? '\0' + id : undefined),
    load(s) {
      if (s !== '\0' + id) return
      for (const type of ['districts', 'games', 'people']) this.addWatchFile(join('src/data', type))
      const json = read()
      if (!isBuild) return `export default ${JSON.stringify('data:application/json,' + encodeURIComponent(json))}`
      const ref = this.emitFile({ type: 'asset', name: 'archive.json', source: json })
      return `export default import.meta.ROLLUP_FILE_URL_${ref}`
    },
  }
}
