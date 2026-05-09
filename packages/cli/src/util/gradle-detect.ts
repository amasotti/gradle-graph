import { access, constants, readFile } from 'node:fs/promises'
import { join, basename } from 'node:path'
import { logger } from './logger.js'

export interface GradleProject {
  projectPath: string
  gradlewPath: string // absolute path to gradlew
  projectName: string // from settings.gradle.kts or directory name
  modules: string[] // subproject names e.g. [':app', ':core']
}

export async function detectGradleProject(projectPath: string): Promise<GradleProject> {
  const gradlewPath = join(projectPath, 'gradlew')

  // Check gradlew exists and is executable
  await access(gradlewPath, constants.X_OK).catch(() => {
    throw new Error(
      `No executable gradlew found at ${gradlewPath}. Run 'gradle wrapper' to generate one.`
    )
  })

  const projectName = await readProjectName(projectPath)
  const modules = await readModules(projectPath)

  logger.debug({ projectPath, projectName, modules }, 'gradle project detected')

  return { projectPath, gradlewPath, projectName, modules }
}

async function readProjectName(projectPath: string): Promise<string> {
  // Try settings.gradle.kts first, then settings.gradle, then directory name
  for (const filename of ['settings.gradle.kts', 'settings.gradle']) {
    const settingsPath = join(projectPath, filename)
    try {
      const content = await readFile(settingsPath, 'utf8')
      const match = content.match(/rootProject\.name\s*=\s*["']([^"']+)["']/)
      if (match?.[1]) return match[1]
    } catch {
      // file doesn't exist, try next
    }
  }
  // Fall back to directory name
  return basename(projectPath) || 'unknown'
}

async function readModules(projectPath: string): Promise<string[]> {
  // Parse include() calls from settings file
  for (const filename of ['settings.gradle.kts', 'settings.gradle']) {
    const settingsPath = join(projectPath, filename)
    try {
      const content = await readFile(settingsPath, 'utf8')
      const modules: string[] = []
      // Match: include(":module") or include(':module') or include("a", "b")
      const re = /include\s*\(\s*((?:["'][^"']+["']\s*,?\s*)+)\s*\)/g
      let m: RegExpExecArray | null
      while ((m = re.exec(content)) !== null) {
        const inner = m[1]
        const nameRe = /["']([^"']+)["']/g
        let nm: RegExpExecArray | null
        while ((nm = nameRe.exec(inner)) !== null) {
          const name = nm[1]
          // Ensure leading colon
          modules.push(name.startsWith(':') ? name : `:${name}`)
        }
      }
      if (modules.length > 0) return modules
    } catch {
      // continue
    }
  }
  return []
}
