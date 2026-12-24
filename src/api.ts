import { expectedBody } from './responses.ts'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'The request failed.'
}

function fallback(status: number): string {
  if (status === 409) return 'This request has changed. Refresh it before saving again.'
  if (status === 429) return 'Too many requests. Wait a moment and try again.'
  if (status === 504) return 'The server timed out. Try again in a moment.'
  return `Request failed (HTTP ${status}).`
}

async function readJson(response: Response): Promise<unknown> {
  const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (mime !== 'application/json' && mime !== 'application/problem+json') return
  try {
    return await response.json()
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
}

async function readResponse<T>(response: Response, method: string, path: string): Promise<T> {
  const { status } = response
  if (method === 'DELETE' && (status === 204 || status === 205)) return undefined as T

  const body = await readJson(response)
  if (!response.ok) {
    const problem = body as { detail?: unknown; error?: unknown } | undefined
    const detail = problem?.detail ?? problem?.error
    const message = typeof detail === 'string' && detail.trim() ? detail : fallback(status)
    throw new ApiError(status, message)
  }
  if (!expectedBody(path, method, body)) {
    throw new ApiError(
      status,
      'The server sent an invalid response. Refresh to check the latest changes.',
    )
  }
  return body as T
}

export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const headers = new Headers({ Accept: 'application/json, application/problem+json' })
  if (data !== undefined) headers.set('Content-Type', 'application/json')
  // Give the server time to report its own 45-second Ollama or 8-second GitHub timeout.
  const signal = AbortSignal.timeout(path === 'draft' ? 50_000 : 12_000)
  try {
    const response = await fetch('/api/' + path, {
      method,
      headers,
      body: JSON.stringify(data),
      signal,
      redirect: 'error',
    })
    if (method === 'HEAD' && response.ok) return undefined as T
    return await readResponse<T>(response, method, path)
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (signal.aborted || (error instanceof Error && error.name === 'TimeoutError')) {
      throw new ApiError(0, 'The request timed out. Refresh before trying again.')
    }
    throw new ApiError(0, 'Cannot reach ScopeRelay. Check that the local server is running.')
  }
}
