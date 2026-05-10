import ora, { type Ora } from 'ora'

const quiet = process.env.GRADLE_GRAPH_QUIET === '1'
const enabled = !quiet && process.stderr.isTTY === true

let spinner: Ora | null = null

export function spinStart(text: string): void {
  if (!enabled) return
  spinner?.stop()
  spinner = ora({ text, stream: process.stderr }).start()
}

export function spinUpdate(text: string): void {
  if (spinner === null) return
  spinner.text = text
}

export function spinSucceed(text: string): void {
  if (spinner === null) return
  spinner.succeed(text)
  spinner = null
}

export function spinFail(text: string): void {
  if (spinner === null) return
  spinner.fail(text)
  spinner = null
}

export function spinStop(): void {
  spinner?.stop()
  spinner = null
}
