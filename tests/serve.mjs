import { createApp } from '../server/app.mjs'
const app = createApp({ path: ':memory:', env: {} })
app.listen(17496, '127.0.0.1')
