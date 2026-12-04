export function apiUrl(path: string): string {
  const baseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')
  const requestPath = path.startsWith('/') ? path : `/${path}`
  return `${baseUrl}${requestPath}`
}

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(url), { ...init, credentials: 'include' })
  const result = response.status === 204 ? null : await response.json()
  if (!response.ok) {
    throw new Error(result?.error ?? `Request failed (${response.status}).`)
  }
  return result as T
}
