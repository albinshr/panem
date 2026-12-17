import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Tiny derived manifest: coverage state only, never roster or narrative payloads.
/** @returns {import('vite').Plugin} */
export function fanCoverage() {
  const id = 'virtual:fan-coverage'
  let directory, isBuild
  return {
    name: 'fan-coverage',
    configResolved({ root, command }) {
      directory = resolve(root, 'src/data/fan-chronicle')
      isBuild = command === 'build'
    },
    hotUpdate({ file, modules }) {
      if (!file.startsWith(directory + '/') || !/\/\d{3}\.json$/.test(file)) return
      const coverage = this.environment.moduleGraph.getModuleById('\0' + id)
      if (coverage) return [...modules, coverage]
    },
    resolveId(source) { if (source === id) return '\0' + id },
    load(source) {
      if (source !== '\0' + id) return
      if (isBuild) this.addWatchFile(directory)
      const coverage = {}
      for (const filename of readdirSync(directory).filter(f => /^\d{3}\.json$/.test(f)).sort()) {
        const path = join(directory, filename)
        if (isBuild) this.addWatchFile(path)
        const record = JSON.parse(readFileSync(path, 'utf8'))
        coverage[record.year] = record.coverage
      }
      return `export default ${JSON.stringify(coverage)}`
    },
  }
}
