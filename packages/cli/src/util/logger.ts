import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import type { Logger } from 'pino'
import { destination, multistream, pino, transport } from 'pino'

export type { Logger }

const LOG_DIR = resolve(homedir(), '.cache', 'gradle-graph', 'logs')
const MAX_LOG_FILES = 5
const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true'

function initLogFile(): string {
  if (isTest) {
    return join(tmpdir(), `gradle-graph-test-${process.pid}.log`)
  }
  try {
    mkdirSync(LOG_DIR, { recursive: true })
    const existing = readdirSync(LOG_DIR)
      .filter((f) => f.endsWith('.log'))
      .map((f) => ({ name: f, mtime: statSync(join(LOG_DIR, f)).mtimeMs }))
      .sort((a, b) => a.mtime - b.mtime)
    while (existing.length >= MAX_LOG_FILES) {
      const oldest = existing.shift()
      if (oldest) unlinkSync(join(LOG_DIR, oldest.name))
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    return join(LOG_DIR, `${timestamp}.log`)
  } catch {
    const fallback = join(tmpdir(), `gradle-graph-${Date.now()}.log`)
    process.stderr.write(
      `[gradle-graph] Cannot write log to ${LOG_DIR}, falling back to ${fallback}\n`
    )
    return fallback
  }
}

const logFilePath = initLogFile()
// GRADLE_GRAPH_QUIET=1 (set by CLI for --json mode) forces file-only output
// so structured stdout is not corrupted by pino-pretty in a TTY.
const quiet = process.env.GRADLE_GRAPH_QUIET === '1'
const isBunRuntime = 'Bun' in globalThis
// Bun's compiled/runtime execution path does not reliably support pino-pretty's
// threaded transport worker, so stay on plain destinations there.
const isDev = process.stdout.isTTY && !quiet && !isTest && !isBunRuntime

const streams = isDev
  ? multistream([
      { stream: transport({ target: 'pino-pretty', options: { colorize: true } }) },
      { stream: destination(logFilePath) },
    ])
  : destination(logFilePath)

export const logger: Logger = pino(
  {
    level: process.env.LOG_LEVEL ?? 'info',
    base: null,
  },
  streams
)

export function setLevel(level: string): void {
  logger.level = level
}
