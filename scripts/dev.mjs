import { createServer } from 'vite'
import { existsSync } from 'node:fs'
import { createApp } from '../server/app.mjs'
if (existsSync('.env')) process.loadEnvFile('.env')
const backend = createApp({ env: { ...process.env, HOST: '127.0.0.1', PUBLIC_ORIGIN: '' } })
const vite = await createServer()
await vite.listen()
backend.listen(4397, '127.0.0.1')
vite.printUrls()
for (const sig of ['SIGINT', 'SIGTERM'])
  process.once(sig, () => {
    backend.close()
    void vite.close()
  })
