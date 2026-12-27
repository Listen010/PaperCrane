import { openAsBlob } from 'node:fs'

// The only write-capable token is scoped to the tag publication job.
// Never follow redirects with it or take an upload URL from build artifacts.
export function github(repo, token) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) throw Error('缺少仓库或 GitHub 凭据')
  return async (path, { method = 'GET', json, file } = {}) => {
    const host = file ? 'uploads.github.com' : 'api.github.com'
    const response = await fetch('https://' + host + '/repos/' + repo + path, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(file ? 300000 : 45000),
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'PaperCrane-release',
        'Content-Type': file ? 'application/octet-stream' : 'application/json',
      },
      body: file ? await openAsBlob(file) : JSON.stringify(json),
    })
    if (!response.ok) {
      const message = await response
        .json()
        .then((r) => r.message)
        .catch(() => null)
      throw Error(method + ' ' + path + ' 返回 ' + response.status + ' ' + (message || ''))
    }
    return response.status === 204 ? null : response.json()
  }
}

export async function releases(api) {
  const all = []
  for (let page = 1; ; page++) {
    const batch = await api('/releases?per_page=100&page=' + page)
    all.push(...batch)
    if (batch.length < 100) return all
  }
}
