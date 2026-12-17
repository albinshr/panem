import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Imported dynamically only when someone searches. Never ship full chronicles in this chunk.
/** @returns {import('vite').Plugin} */
export function fanIndex() {
  const id = 'virtual:fan-search-index'
  let directory, isBuild
  return {
    name: 'fan-search-index',
    configResolved({ root, command }) {
      directory = resolve(root, 'src/data/fan-chronicle')
      isBuild = command === 'build'
    },
    hotUpdate({ file, modules }) {
      if (!file.startsWith(directory + '/') || !/\/\d{3}\.json$/.test(file)) return
      const index = this.environment.moduleGraph.getModuleById('\0' + id)
      if (index) return [...modules, index]
    },
    resolveId(source) { if (source === id) return '\0' + id },
    load(source) {
      if (source !== '\0' + id) return
      if (isBuild) this.addWatchFile(directory)
      const rows = []
      for (const filename of readdirSync(directory).filter(f => /^\d{3}\.json$/.test(f)).sort()) {
        const path = join(directory, filename)
        if (isBuild) this.addWatchFile(path)
        const { id: entryId, year, roster, victors } = JSON.parse(readFileSync(path, 'utf8'))
        for (const { id, name, district } of roster) rows.push([name, year, district, victors.includes(name) ? 1 : 0, id])
        victors.forEach((name, index) => {
          if (!roster.some(row => row.name === name)) rows.push([name, year, null, 1, `${entryId}-victor-${index + 1}`])
        })
      }
      return `export default ${JSON.stringify(rows)}`
    },
  }
}
