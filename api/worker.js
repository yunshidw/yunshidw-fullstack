import { handleApi } from './core.js'

/**
 * Cloudflare Worker entry point.
 *
 * Deploy as an API-only worker (set the app's API base to this worker's URL),
 * or pair it with the `pwa/` directory as static assets so that `/api/*`
 * reaches this worker and everything else is served from the PWA folder.
 */
export default {
  async fetch(request) {
    return handleApi(request)
  },
}
