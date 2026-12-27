import { Worker } from 'node:worker_threads'

let tail = Promise.resolve()
export function processPhoto(bytes, illustration = false) {
  const result = tail
    .then(
      () =>
        new Promise((resolve) => {
          const worker = new Worker(new URL('./resize.mjs', import.meta.url), {
            workerData: { bytes, illustration },
            execArgv: [],
            resourceLimits: { maxOldGenerationSizeMb: 192, stackSizeMb: 4 },
          })
          const timer = setTimeout(() => worker.terminate(), 8_000)
          let value
          worker.once('message', (v) => {
            value = v
          })
          worker.once('error', () => {
            value = undefined
          })
          worker.once('exit', (code) => {
            clearTimeout(timer)
            resolve(code === 0 ? value : undefined)
          })
        }),
    )
    .catch(() => undefined)
  tail = result.then(() => {})
  return result
}

// Compare the layout and average colors of the whole image. Similar subject
// matter alone (e.g. two hospital beds) should not collapse into one asset.
export function samePicture(a, b) {
  if (!a?.length || a.length !== b?.length) return false
  let distance = 0
  for (let i = 0; i < a.length; i++) {
    distance += Math.abs(a[i] - b[i])
    if (distance > a.length * 3.5) return false
  }
  return true
}
