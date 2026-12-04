export function stripeTestConfigurationError(secretKey, webhookSecret) {
  if (!secretKey || !webhookSecret) {
    return 'Stripe test checkout is not configured. Set a test secret key and webhook secret in server/.env.'
  }
  if (!secretKey.startsWith('sk_test_') || !webhookSecret.startsWith('whsec_')) {
    return 'Only Stripe test-mode keys are accepted by this project.'
  }
  return null
}

export function testUsdCentsFromMillimes(totalMillimes, dinarsPerUsd) {
  if (!Number.isSafeInteger(totalMillimes) || totalMillimes < 1) {
    throw new RangeError('The order total must be a positive safe integer in millimes.')
  }
  if (!Number.isFinite(dinarsPerUsd) || dinarsPerUsd <= 0) {
    throw new RangeError('The test exchange rate must be a positive finite number.')
  }

  const cents = Math.round(totalMillimes * 100 / (dinarsPerUsd * 1000))
  if (!Number.isSafeInteger(cents) || cents < 1) {
    throw new RangeError('The converted test total must be a positive safe integer in cents.')
  }
  return cents
}
