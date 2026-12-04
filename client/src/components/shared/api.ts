export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, credentials: 'include' })
  const result = response.status === 204 ? null : await response.json()
  if (!response.ok) {
    throw new Error(result?.error ?? `Request failed (${response.status}).`)
  }
  return result as T
}
