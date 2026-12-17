import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Imported dynamically only when someone searches. Never ship full theory prose in this chunk.
/** @returns {import('vite').Plugin} */
export function theoryIndex() {
  const id = 'virtual:theory-search-index'
  let directory, isBuild
  return {
    name: 'theory-search-index',
    configResolved({ root, command }) {
      directory = resolve(root, 'src/data/theories')
      isBuild = command === 'build'
    },
    hotUpdate({ file, modules }) {
      if (!file.startsWith(directory + '/') || !/[a-z0-9-]+\.json$/.test(file)) return
      const index = this.environment.moduleGraph.getModuleById('\0' + id)
      if (index) return [...modules, index]
    },
    resolveId(source) { if (source === id) return '\0' + id },
    load(source) {
      if (source !== '\0' + id) return
      if (isBuild) this.addWatchFile(directory)
      const rows = []
      for (const filename of readdirSync(directory).filter(f => /^[a-z0-9-]+\.json$/.test(f)).sort()) {
        const path = join(directory, filename)
        if (isBuild) this.addWatchFile(path)
        const { id, title, question } = JSON.parse(readFileSync(path, 'utf8'))
        rows.push([title, id, question])
      }
      return `export default ${JSON.stringify(rows)}`
    },
  }
}
