import type { Settings } from '@/types'

export function canSync(settings: Pick<Settings, 'owner' | 'repo' | 'branch' | 'token'>): boolean {
  return Boolean(settings.owner.trim() && settings.repo.trim() && settings.branch.trim() && settings.token.trim())
}

export function normalizeCredentials(input: { owner: string; repo: string; branch: string; token: string }): {
  owner: string
  repo: string
  branch: string
  token: string
} {
  let owner = input.owner.trim()
  let repo = input.repo.trim().replace(/\.git$/, '')
  const url = repo.match(/github\.com[/:]([^/\s]+)\/([^/\s]+)/i)
  if (url) {
    owner = url[1] ?? owner
    repo = (url[2] ?? '').replace(/\.git$/, '')
  } else if (repo.includes('/')) {
    const [left, right] = repo.split('/')
    if (!owner && left) owner = left
    repo = (right ?? '').replace(/\.git$/, '')
  }
  return {
    owner,
    repo,
    branch: input.branch.trim() || 'main',
    token: input.token.replace(/\s+/g, ''),
  }
}
