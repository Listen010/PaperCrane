import { defineConfig } from '@playwright/test'
import defaults from './playwright.config'

// Serve the actual portable static build below a repository directory. Root
// asset requests must fail here just as they would on a project Pages site.
const origin = 'http://127.0.0.1:17512'
export default defineConfig({
  ...defaults,
  use: { ...defaults.use, baseURL: origin },
  // These cases require a persistent server-side photo library.
  testIgnore: '**/web-photos.spec.ts',
  webServer: {
    command:
      'vite preview --outDir dist-static --base /PaperCrane/ --host 127.0.0.1 --port 17512 --strictPort',
    url: origin + '/PaperCrane/',
    reuseExistingServer: false,
  },
})
