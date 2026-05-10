import { vi } from 'vitest'

vi.mock('../../src/server/ui-embedded.generated.js', () => ({
  EMBEDDED_UI_BUNDLE: { buildId: '', files: [] },
}))
