import { useEffect, useState, type FormEvent } from 'react'
import type { DashboardUser } from '../../../type'
import { apiRequest } from '../../shared/api'

type Props = {
  currentUserId: string
}

function UserManagementPanel({ currentUserId }: Props) {
  const [users, setUsers] = useState<DashboardUser[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<DashboardUser['role']>('staff')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiRequest<DashboardUser[]>('/api/admin/users')
      .then(setUsers)
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : 'Could not load users.')
      })
      .finally(() => setLoading(false))
  }, [])

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      const user = await apiRequest<DashboardUser>('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, role }),
      })
      setUsers((current) => [...current, user])
      setName('')
      setEmail('')
      setPassword('')
      setRole('staff')
      setNotice(`Created ${user.role} account for ${user.name}.`)
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create user.')
    }
  }

  async function updateUser(user: DashboardUser, changes: Pick<DashboardUser, 'role' | 'isActive'>) {
    setError('')
    setNotice('')
    try {
      const updated = await apiRequest<DashboardUser>(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      })
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item))
      setNotice(`Updated access for ${updated.name}.`)
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Could not update user.')
    }
  }

  return (
    <section className="dashboard-panel" aria-labelledby="users-title">
      <div className="dashboard-panel__heading">
        <div>
          <p className="eyebrow">TEAM ACCESS</p>
          <h2 id="users-title">User management</h2>
        </div>
      </div>
      {error && <p className="admin-alert" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      <form className="admin-form admin-form--grid user-create-form" onSubmit={(event) => void createUser(event)}>
        <label>
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} />
        </label>
        <label>
          Email
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <label>
          Temporary password
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={10}
          />
        </label>
        <label>
          Role
          <select value={role} onChange={(event) => setRole(event.target.value as DashboardUser['role'])}>
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <button className="admin-submit" type="submit">Create account</button>
      </form>
      <p className="dashboard-help">Passwords are stored as salted scrypt hashes and are never shown here.</p>
      {loading && <p className="shop-message">Loading user accounts…</p>}
      <ul className="admin-list user-list">
        {users.map((user) => {
          const isCurrentUser = user.id === currentUserId
          return (
            <li key={user.id}>
              <span>
                <strong>{user.name}</strong> · {user.email} · {user.role}
                {isCurrentUser ? ' · you' : ''}
                {!user.isActive ? ' · inactive' : ''}
              </span>
              {!isCurrentUser && (
                <div className="user-list__actions">
                  <select
                    aria-label={`Role for ${user.name}`}
                    value={user.role}
                    onChange={(event) =>
                      void updateUser(user, {
                        role: event.target.value as DashboardUser['role'],
                        isActive: user.isActive,
                      })
                    }
                  >
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    className="admin-secondary"
                    type="button"
                    onClick={() => void updateUser(user, { role: user.role, isActive: !user.isActive })}
                  >
                    {user.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default UserManagementPanel
