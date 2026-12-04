import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const saltLength = 16
const keyLength = 64

export function hashPassword(password) {
  const salt = randomBytes(saltLength).toString('hex')
  const hash = scryptSync(password, salt, keyLength).toString('hex')
  return `scrypt$${salt}$${hash}`
}

export function verifyPassword(password, passwordHash) {
  const [algorithm, salt, storedHash] = passwordHash.split('$')
  if (algorithm !== 'scrypt' || !salt || !storedHash) {
    return false
  }

  const storedBuffer = Buffer.from(storedHash, 'hex')
  const candidateBuffer = scryptSync(password, salt, keyLength)
  return (
    storedBuffer.length === candidateBuffer.length &&
    timingSafeEqual(storedBuffer, candidateBuffer)
  )
}
