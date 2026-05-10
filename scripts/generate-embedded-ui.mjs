import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

const rootDir = process.cwd()
const packageJsonPath = join(rootDir, 'package.json')
const uiDistDir = join(rootDir, 'packages', 'ui', 'dist')
const outFile = join(rootDir, 'packages', 'cli', 'src', 'server', 'ui-embedded.generated.ts')

function walk(dir) {
  const entries = readdirSync(dir, { withFileTypes: true })
  const files = []

  for (const entry of entries) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...walk(fullPath))
      continue
    }
    if (entry.isFile()) files.push(fullPath)
  }

  return files
}

const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
const version = typeof pkg.version === 'string' ? pkg.version : '0.0.0'
const uiFiles = walk(uiDistDir).sort()
const hash = createHash('sha256')

const files = uiFiles.map((filePath) => {
  const relativePath = relative(uiDistDir, filePath).split('\\').join('/')
  const content = readFileSync(filePath)
  hash.update(relativePath)
  hash.update('\0')
  hash.update(content)
  return {
    relativePath,
    contentsBase64: content.toString('base64'),
  }
})

const buildId = `${version}-${hash.digest('hex').slice(0, 12)}`
const source =
  `export const EMBEDDED_UI_BUNDLE = ${JSON.stringify({ buildId, files }, null, 2)} as const\n`

mkdirSync(dirname(outFile), { recursive: true })
writeFileSync(outFile, source)
process.stdout.write(`Embedded UI bundle written to ${outFile}\n`)
