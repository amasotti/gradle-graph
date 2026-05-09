import { pino, transport, multistream } from 'pino'
import type { Logger } from 'pino'
import { mkdirSync, readdirSync, unlinkSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir, tmpdir } from 'node:os'

export type { Logger }

const LOG_DIR = resolve(homedir(), '.cache', 'gradle-graph', 'logs')
const MAX_LOG_FILES = 5

function initLogFile(): string {
  try {
    mkdirSync(LOG_DIR, { recursive: true })
    const existing = readdirSync(LOG_DIR)
      .filter((f) => f.endsWith('.log'))
      .map((f) => ({ name: f, mtime: statSync(join(LOG_DIR, f)).mtimeMs }))
      .sort((a, b) => a.mtime - b.mtime)
    while (existing.length >= MAX_LOG_FILES) {
      const oldest = existing.shift()!
      unlinkSync(join(LOG_DIR, oldest.name))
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
const isDev = process.stdout.isTTY

const streams = isDev
  ? multistream([
      { stream: transport({ target: 'pino-pretty', options: { colorize: true } }) },
      { stream: pino.destination(logFilePath) },
    ])
  : pino.destination(logFilePath)

export const logger: Logger = pino(
  {
    level: process.env['LOG_LEVEL'] ?? 'info',
    base: null,
  },
  streams
)

export function setLevel(level: string): void {
  logger.level = level
}
