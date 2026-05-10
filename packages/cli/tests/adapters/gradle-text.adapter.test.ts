import { describe, expect, it } from 'vitest'
import { GradleTextAdapter } from '../../src/adapters/gradle-text.js'

describe('GradleTextAdapter.extract', () => {
  it('rejects when the gradle process itself fails to start', async () => {
    const adapter = new GradleTextAdapter()

    await expect(
      adapter.extract({
        projectPath: process.cwd(),
        configurations: ['runtimeClasspath'],
        gradleCmd: '__definitely_missing_gradle_binary__',
      })
    ).rejects.toThrow()
  })
})
