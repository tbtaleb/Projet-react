import jwt from 'jsonwebtoken'
import { User } from './models/User.js'
import { hashPassword, verifyPassword } from './passwords.js'

export const adminCookieName = 'nerdvana_admin'

const tokenLifetimeSeconds = 2 * 60 * 60

function isJwtConfigured() {
  return Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32)
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/api/admin',
    maxAge: tokenLifetimeSeconds * 1000,
  }
}

export async function ensureInitialAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) {
    return
  }
  if (!isJwtConfigured()) {
    throw new Error('JWT_SECRET must contain at least 32 characters.')
  }

  const existingUser = await User.findOne({ email })
  if (existingUser) {
    if (existingUser.role !== 'admin') {
      throw new Error('ADMIN_EMAIL belongs to a non-admin account.')
    }
    return
  }

  await User.create({
    name: 'Nerdvana Admin',
    email,
    passwordHash: hashPassword(password),
    role: 'admin',
  })
  console.log(`Created initial admin account for ${email}.`)
}

export async function loginAdmin(request, response) {
  if (!isJwtConfigured()) {
    return response.status(503).json({
      error: 'Set a 32-character JWT_SECRET in server/.env before signing in.',
    })
  }

  const { email, password } = request.body ?? {}
  if (typeof email !== 'string' || typeof password !== 'string') {
    return response.status(400).json({ error: 'Email and password are required.' })
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() })
  if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
    return response.status(401).json({ error: 'Email or password is incorrect.' })
  }

  const token = jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: tokenLifetimeSeconds,
  })
  response.cookie(adminCookieName, token, cookieOptions())
  return response.json(serializeUser(user))
}

export function logoutAdmin(_request, response) {
  response.clearCookie(adminCookieName, cookieOptions())
  response.sendStatus(204)
}

export async function requireUser(request, response, next) {
  if (!isJwtConfigured()) {
    return response.status(503).json({
      error: 'Dashboard access is not configured. Check server/.env.',
    })
  }

  const token = request.cookies[adminCookieName]
  if (!token) {
    return response.status(401).json({ error: 'Dashboard sign-in required.' })
  }

  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return response.status(401).json({ error: 'Dashboard session expired. Sign in again.' })
  }
  if (typeof payload === 'string' || typeof payload.sub !== 'string') {
    return response.status(401).json({ error: 'Dashboard sign-in required.' })
  }

  const user = await User.findById(payload.sub)
  if (!user || !user.isActive) {
    return response.status(401).json({ error: 'Dashboard account is inactive.' })
  }

  request.user = serializeUser(user)
  return next()
}

function requireRoles(roles) {
  return (request, response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return response.status(403).json({ error: 'You do not have permission to do this.' })
    }
    return next()
  }
}

export const requireAdmin = [requireUser, requireRoles(['admin'])]
export const requireStaff = [requireUser, requireRoles(['admin', 'staff'])]

export function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  }
}
