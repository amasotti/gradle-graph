import { accessSync, constants, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const rootDir = process.cwd()
const entrypoint = join(rootDir, 'dist', 'cli', 'index.js')
const outputDir = join(rootDir, 'artifacts')

function resolveBun() {
  const explicit = process.env.BUN_BIN
  if (explicit) return explicit

  const candidates = ['bun', join(homedir(), '.bun', 'bin', 'bun'), '/opt/homebrew/bin/bun', '/usr/local/bin/bun']
  for (const candidate of candidates) {
    const probe = spawnSync(candidate, ['--version'], { stdio: 'ignore' })
    if (probe.status === 0) return candidate
  }
  return 'bun'
}

function detectTarget() {
  if (process.env.BUN_TARGET) return process.env.BUN_TARGET

  const platforms = {
    linux: 'bun-linux',
    darwin: 'bun-darwin',
    win32: 'bun-windows',
  }
  const archs = {
    x64: 'x64',
    arm64: 'arm64',
  }

  const platform = platforms[process.platform]
  const arch = archs[process.arch]
  if (!platform || !arch) {
    throw new Error(
      `Unsupported platform/arch for default Bun target: ${process.platform}/${process.arch}. Set BUN_TARGET explicitly.`
    )
  }
  return `${platform}-${arch}`
}

function defaultOutfile(target) {
  return join(outputDir, `gradle-graph-${target}${target.includes('windows') ? '.exe' : ''}`)
}

const bun = resolveBun()
const target = detectTarget()
const outfile = process.env.BUN_OUTFILE ?? defaultOutfile(target)

accessSync(entrypoint, constants.R_OK)
mkdirSync(outputDir, { recursive: true })

const result = spawnSync(
  bun,
  ['build', entrypoint, '--compile', `--target=${target}`, `--outfile=${outfile}`],
  {
    cwd: rootDir,
    stdio: 'inherit',
  }
)

if (result.error) {
  throw result.error
}
if (result.status !== 0) {
  process.exit(result.status ?? 1)
}

process.stdout.write(`Bun binary written to ${outfile}\n`)
