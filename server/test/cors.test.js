import assert from 'node:assert/strict'
import test from 'node:test'
import { createClientCorsMiddleware } from '../src/cors.js'

function createResponse() {
  return {
    headers: {},
    status: undefined,
    setHeader(name, value) {
      this.headers[name] = value
    },
    sendStatus(status) {
      this.status = status
      return this
    },
  }
}

test('allows credentialed requests and preflights from the configured frontend origin', () => {
  const middleware = createClientCorsMiddleware('https://nerdvana.onrender.com/')
  const response = createResponse()
  let nextCalled = false

  middleware(
    { headers: { origin: 'https://nerdvana.onrender.com' }, method: 'GET' },
    response,
    () => {
      nextCalled = true
    },
  )

  assert.equal(nextCalled, true)
  assert.equal(response.headers['Access-Control-Allow-Origin'], 'https://nerdvana.onrender.com')
  assert.equal(response.headers['Access-Control-Allow-Credentials'], 'true')
  assert.equal(response.headers.Vary, 'Origin')

  const preflightResponse = createResponse()
  middleware(
    { headers: { origin: 'https://nerdvana.onrender.com' }, method: 'OPTIONS' },
    preflightResponse,
    () => assert.fail('Allowed preflight should end in the CORS middleware.'),
  )

  assert.equal(preflightResponse.status, 204)
  assert.equal(preflightResponse.headers['Access-Control-Allow-Methods'], 'GET,POST,PATCH,OPTIONS')
  assert.equal(preflightResponse.headers['Access-Control-Allow-Headers'], 'Content-Type')
})

test('rejects preflights from origins other than the configured frontend', () => {
  const middleware = createClientCorsMiddleware('https://nerdvana.onrender.com')
  const response = createResponse()
  let nextCalled = false

  middleware(
    { headers: { origin: 'https://other-site.onrender.com' }, method: 'OPTIONS' },
    response,
    () => {
      nextCalled = true
    },
  )

  assert.equal(response.status, 403)
  assert.equal(nextCalled, false)
  assert.equal(response.headers['Access-Control-Allow-Origin'], undefined)
})

test('requires a valid HTTP or HTTPS frontend URL', () => {
  assert.throws(
    () => createClientCorsMiddleware('file:///tmp/site'),
    /CLIENT_URL must be a valid HTTP or HTTPS URL/,
  )
})
