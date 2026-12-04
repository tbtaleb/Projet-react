export function createClientCorsMiddleware(clientUrl) {
  let allowedOrigin
  try {
    const parsedUrl = new URL(clientUrl)
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error()
    }
    allowedOrigin = parsedUrl.origin
  } catch {
    throw new Error('CLIENT_URL must be a valid HTTP or HTTPS URL.')
  }

  return (request, response, next) => {
    const origin = request.headers.origin
    const isAllowedOrigin = origin === allowedOrigin

    if (isAllowedOrigin) {
      response.setHeader('Access-Control-Allow-Origin', allowedOrigin)
      response.setHeader('Access-Control-Allow-Credentials', 'true')
      response.setHeader('Vary', 'Origin')
    }

    if (request.method === 'OPTIONS') {
      if (!isAllowedOrigin) {
        return response.sendStatus(403)
      }

      response.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS')
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
      return response.sendStatus(204)
    }

    return next()
  }
}
