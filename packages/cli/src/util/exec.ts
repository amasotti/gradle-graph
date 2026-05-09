import { spawn } from 'node:child_process'
import { logger } from './logger.js'

export interface ExecResult {
  stdout: string
  stderr: string
  exitCode: number
}

export class ExecError extends Error {
  constructor(
    public readonly cmd: string,
    public readonly result: ExecResult
  ) {
    super(`Command failed (exit ${result.exitCode}): ${cmd}\n${result.stderr}`)
    this.name = 'ExecError'
  }
}

export function exec(cmd: string, args: string[], cwd: string): Promise<ExecResult> {
  return new Promise((resolve, reject) => {
    logger.debug({ cmd, args, cwd }, 'exec')
    const chunks: Buffer[] = []
    const errChunks: Buffer[] = []

    const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] })

    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => errChunks.push(chunk))

    let settled = false
    child.on('error', (err) => {
      settled = true
      reject(err)
    })
    child.on('close', (code) => {
      if (settled) return
      const result: ExecResult = {
        stdout: Buffer.concat(chunks).toString('utf8'),
        stderr: Buffer.concat(errChunks).toString('utf8'),
        exitCode: code ?? 1,
      }
      if (result.exitCode !== 0) {
        reject(new ExecError(`${cmd} ${args.join(' ')}`, result))
      } else {
        resolve(result)
      }
    })
  })
}
