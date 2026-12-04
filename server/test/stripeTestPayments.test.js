import assert from 'node:assert/strict'
import test from 'node:test'
import {
  stripeTestConfigurationError,
  testUsdCentsFromMillimes,
} from '../src/stripeTestPayments.js'

test('requires Stripe test-mode keys', () => {
  assert.equal(stripeTestConfigurationError('', ''), 'Stripe test checkout is not configured. Set a test secret key and webhook secret in server/.env.')
  assert.equal(stripeTestConfigurationError('sk_live_example', 'whsec_example'), 'Only Stripe test-mode keys are accepted by this project.')
  assert.equal(stripeTestConfigurationError('sk_test_example', 'whsec_example'), null)
})

test('converts millimes to USD cents using the configured sandbox rate', () => {
  assert.equal(testUsdCentsFromMillimes(8000, 3), 267)
  assert.equal(testUsdCentsFromMillimes(4000, 3), 133)
  assert.equal(testUsdCentsFromMillimes(12000, 3), 400)
})

test('rejects invalid totals and exchange rates', () => {
  assert.throws(() => testUsdCentsFromMillimes(0, 3), RangeError)
  assert.throws(() => testUsdCentsFromMillimes(8000, 0), RangeError)
})
