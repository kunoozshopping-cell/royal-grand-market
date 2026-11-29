import { readDesk } from './data.mjs'
import { getShell } from './shell.mjs'

const EMPTY_SHELL =
  '<!doctype html><html><head><title>RGM</title></head><body><div id="root"></div></body></html>'

/**
 * Fetch SPA shell + desk in parallel — sequential awaits were doubling homepage TTFB.
 */
export async function loadShellAndDesk(req) {
  const [shellSettled, deskSettled] = await Promise.allSettled([getShell(req), readDesk()])
  const shell = shellSettled.status === 'fulfilled' ? shellSettled.value : EMPTY_SHELL
  const desk = deskSettled.status === 'fulfilled' ? deskSettled.value : null
  return { shell, desk, shellFailed: shellSettled.status !== 'fulfilled' }
}
