import type { Settings } from '@/types'
import { base64ToBytes, bytesToBase64, toArrayBuffer } from '@/lib/bytes'

export interface StoredFile {
  sha: string
  bytes: Uint8Array
}

export interface GithubClient {
  checkRepo(): Promise<void>
  getFile(path: string): Promise<StoredFile | null>
  putFile(path: string, bytes: Uint8Array, message: string, sha: string | null): Promise<void>
  deleteFile(path: string, message: string): Promise<void>
}

export class GithubError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'GithubError'
    this.status = status
  }
}

export function explainGithubStatus(status: number): string {
  if (status === 401) return 'Токен не принят. Нужны права Contents: чтение и запись для этого репозитория.'
  if (status === 403) return 'GitHub отклонил запрос. Проверьте права токена или подождите, если сработал лимит.'
  if (status === 404) return 'Репозиторий не найден. Проверьте владельца, имя и что токен имеет к нему доступ.'
  if (status === 409) return 'Данные на GitHub изменились во время синхронизации. Повторите попытку.'
  if (status === 422) return 'GitHub не принял файл. Проверьте имя ветки.'
  if (status === 0) return 'Нет соединения с GitHub. Данные сохранены на устройстве.'
  return `GitHub ответил ошибкой ${status}.`
}

export function createGithubClient(settings: Pick<Settings, 'owner' | 'repo' | 'branch' | 'token'>): GithubClient {
  const root = `/repos/${encodeURIComponent(settings.owner)}/${encodeURIComponent(settings.repo)}`

  async function request(path: string, init: RequestInit = {}): Promise<Response> {
    try {
      return await fetch(`https://api.github.com${path}`, {
        ...init,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${settings.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...init.headers,
        },
      })
    } catch {
      throw new GithubError(0, explainGithubStatus(0))
    }
  }

  async function fail(response: Response, fallbackStatus?: number): Promise<never> {
    const status = response.status || fallbackStatus || 0
    let message = explainGithubStatus(status)
    try {
      const data = (await response.json()) as { message?: string }
      const raw = data.message?.toLowerCase() ?? ''
      if (raw.includes('rate limit')) {
        message = 'GitHub временно ограничил число запросов. Подождите немного и повторите синхронизацию.'
      } else if (raw.includes('branch') && raw.includes('not found')) {
        message = 'Ветка не найдена. Обычно она называется main.'
      } else if (status === 401) {
        message = 'Токен не принят. Создайте fine-grained token с правом Contents: Read and write для этого репозитория.'
      }
    } catch {
      message = explainGithubStatus(status)
    }
    throw new GithubError(status, message)
  }

  return {
    async checkRepo() {
      const response = await request(root)
      if (!response.ok) await fail(response)
    },

    async getFile(path: string) {
      const response = await request(`${root}/contents/${encodePath(path)}?ref=${encodeURIComponent(settings.branch)}`)
      if (response.status === 404) return null
      if (!response.ok) await fail(response)
      const data = (await response.json()) as { type?: string; sha?: string; content?: string }
      if (data.type && data.type !== 'file') return null
      if (!data.sha || !data.content) return null
      return { sha: data.sha, bytes: base64ToBytes(data.content) }
    },

    async putFile(path: string, bytes: Uint8Array, message: string, sha: string | null) {
      const send = async (fileSha: string | null) => {
        const body: Record<string, string> = {
          message,
          content: bytesToBase64(bytes),
          branch: settings.branch,
        }
        if (fileSha) body.sha = fileSha
        return request(`${root}/contents/${encodePath(path)}`, { method: 'PUT', body: JSON.stringify(body) })
      }

      let response = await send(sha)
      if (response.status === 422 && !sha) {
        const existing = await this.getFile(path)
        if (existing) response = await send(existing.sha)
      }
      if (!response.ok) await fail(response)
    },

    async deleteFile(path: string, message: string) {
      const existing = await this.getFile(path)
      if (!existing) return
      const response = await request(`${root}/contents/${encodePath(path)}`, {
        method: 'DELETE',
        body: JSON.stringify({ message, sha: existing.sha, branch: settings.branch }),
      })
      if (response.status === 404) return
      if (!response.ok) await fail(response)
    },
  }
}

function encodePath(path: string): string {
  return path.split('/').map((part) => encodeURIComponent(part)).join('/')
}

export function fileToBlob(bytes: Uint8Array, mime: string): Blob {
  return new Blob([toArrayBuffer(bytes)], { type: mime })
}
