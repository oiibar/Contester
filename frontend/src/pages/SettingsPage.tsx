import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  useChangePasswordMutation,
  useDeleteAccountMutation,
  useLogoutAllMutation,
  useResendVerificationMutation,
  useUpdateProfileMutation,
} from '@/api/endpoints'
import type { CurrentUser } from '@/api/types'
import { useSession, useSetSession } from '@/features/auth/session'
import { COUNTRY_OPTIONS } from '@/lib/countries'
import { errorMessage, fieldErrors, statusOf } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { toast } from '@/lib/toast'
import { compact, validateLength, validatePassword, validateUsername } from '@/lib/validation'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Alert, Badge } from '@/components/ui/Feedback'
import { PasswordField, SelectField, TextArea, TextField } from '@/components/ui/Field'

const orNull = (v: string) => (v.trim() ? v.trim() : null)

function ProfileForm({ user }: { user: CurrentUser }) {
  const [update, { isLoading }] = useUpdateProfileMutation()
  const [form, setForm] = useState({
    username: user.username,
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    bio: user.bio ?? '',
    country: user.country ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = compact({
      username: validateUsername(form.username.trim()),
      firstName: validateLength(form.firstName.trim(), { label: 'First name', max: 50 }),
      lastName: validateLength(form.lastName.trim(), { label: 'Last name', max: 50 }),
      bio: validateLength(form.bio.trim(), { label: 'Bio', max: 500 }),
    })
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      await update({
        username: form.username.trim(),
        firstName: orNull(form.firstName),
        lastName: orNull(form.lastName),
        bio: orNull(form.bio),
        country: form.country || null,
      }).unwrap()
      toast.success('Profile saved.')
    } catch (err) {
      const fields = fieldErrors(err)
      if (Object.keys(fields).length) setErrors(fields)
      else if (statusOf(err) === 409) setErrors({ username: 'That username is taken.' })
      else toast.error(errorMessage(err))
    }
  }

  return (
    <section className="card" aria-labelledby="profile-heading">
      <h2 id="profile-heading" className="card__title">
        Profile
      </h2>
      <form className="form" onSubmit={onSubmit} noValidate>
        <TextField
          label="Username"
          autoComplete="username"
          maxLength={20}
          value={form.username}
          onChange={set('username')}
          error={errors.username}
          hint="3–20 characters: letters, digits and underscores."
        />
        <div className="grid grid--2">
          <TextField
            label="First name"
            autoComplete="given-name"
            maxLength={50}
            value={form.firstName}
            onChange={set('firstName')}
            error={errors.firstName}
          />
          <TextField
            label="Last name"
            autoComplete="family-name"
            maxLength={50}
            value={form.lastName}
            onChange={set('lastName')}
            error={errors.lastName}
          />
        </div>
        <SelectField
          label="Country"
          value={form.country}
          placeholder="Not set"
          options={COUNTRY_OPTIONS}
          onChange={set('country')}
          error={errors.country}
        />
        <TextArea
          label="Bio"
          maxLength={500}
          rows={4}
          value={form.bio}
          onChange={set('bio')}
          error={errors.bio}
          hint={`${form.bio.length}/500 characters`}
        />
        <div className="form__actions">
          <Button type="submit" loading={isLoading}>
            Save profile
          </Button>
        </div>
      </form>
    </section>
  )
}

function PasswordForm() {
  const [change, { isLoading }] = useChangePasswordMutation()
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = compact({
      current: form.current ? undefined : 'Enter your current password.',
      next: validatePassword(form.next),
      confirm: form.confirm === form.next ? undefined : 'Passwords do not match.',
    })
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      await change({ currentPassword: form.current, newPassword: form.next }).unwrap()
      setForm({ current: '', next: '', confirm: '' })
      toast.success('Password changed. Other devices have been logged out.')
    } catch (err) {
      const fields = fieldErrors(err)
      if (fields.currentPassword) setErrors({ current: fields.currentPassword })
      else if (fields.newPassword) setErrors({ next: fields.newPassword })
      else if (statusOf(err) === 400 || statusOf(err) === 403)
        setErrors({ current: 'Current password is wrong.' })
      else toast.error(errorMessage(err))
    }
  }

  return (
    <section className="card" aria-labelledby="password-heading">
      <h2 id="password-heading" className="card__title">
        Password
      </h2>
      <form className="form" onSubmit={onSubmit} noValidate>
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          value={form.current}
          onChange={set('current')}
          error={errors.current}
        />
        <PasswordField
          label="New password"
          autoComplete="new-password"
          maxLength={128}
          value={form.next}
          onChange={set('next')}
          error={errors.next}
          hint="At least 8 characters with a letter and a digit."
        />
        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          maxLength={128}
          value={form.confirm}
          onChange={set('confirm')}
          error={errors.confirm}
        />
        <div className="form__actions">
          <Button type="submit" loading={isLoading}>
            Change password
          </Button>
        </div>
      </form>
    </section>
  )
}

function EmailSection({ user }: { user: CurrentUser }) {
  const [resend, { isLoading }] = useResendVerificationMutation()
  return (
    <section className="card" aria-labelledby="email-heading">
      <h2 id="email-heading" className="card__title">
        E-mail
      </h2>
      <div className="row" style={{ marginBottom: 12 }}>
        <span>{user.email}</span>
        {user.emailVerified ? (
          <Badge tone="success">Verified</Badge>
        ) : (
          <Badge tone="warning">Not verified</Badge>
        )}
      </div>
      {!user.emailVerified && (
        <Alert
          tone="warning"
          action={
            <Button
              size="sm"
              variant="secondary"
              loading={isLoading}
              onClick={async () => {
                try {
                  await resend().unwrap()
                  toast.success('Verification e-mail sent.')
                } catch (e) {
                  toast.error(errorMessage(e))
                }
              }}
            >
              Resend verification e-mail
            </Button>
          }
        >
          Verify your address to post in discussions.
        </Alert>
      )}
    </section>
  )
}

function DangerZone() {
  const navigate = useNavigate()
  const setSession = useSetSession()
  const [logoutAll, logoutAllState] = useLogoutAllMutation()
  const [remove, removeState] = useDeleteAccountMutation()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | undefined>()

  async function onLogoutAll() {
    try {
      await logoutAll().unwrap()
      setSession(null)
      toast.info('Logged out on every device.')
      navigate('/login')
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  async function onDelete(e: FormEvent) {
    e.preventDefault()
    if (!password) {
      setError('Enter your password to confirm.')
      return
    }
    try {
      await remove({ password }).unwrap()
      setOpen(false)
      setSession(null)
      toast.info('Your account has been deleted.')
      navigate('/')
    } catch (err) {
      const status = statusOf(err)
      setError(status === 400 || status === 403 ? 'Wrong password.' : errorMessage(err))
    }
  }

  return (
    <section className="card" aria-labelledby="sessions-heading">
      <h2 id="sessions-heading" className="card__title">
        Sessions and account
      </h2>
      <div className="stack">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <p className="muted" style={{ margin: 0 }}>
            Log out on every device, including this one.
          </p>
          <Button
            variant="secondary"
            loading={logoutAllState.isLoading}
            onClick={() => void onLogoutAll()}
          >
            Log out everywhere
          </Button>
        </div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <p className="muted" style={{ margin: 0 }}>
            Permanently delete your account, submissions and comments.
          </p>
          <Button
            variant="danger"
            onClick={() => {
              setPassword('')
              setError(undefined)
              setOpen(true)
            }}
          >
            Delete account
          </Button>
        </div>
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete your account?"
        description="This deletes your account, all submissions and all comments. It cannot be undone."
      >
        <form className="form" onSubmit={onDelete} noValidate>
          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error}
          />
          <div className="form__actions" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={removeState.isLoading}>
              Delete my account
            </Button>
          </div>
        </form>
      </Dialog>
    </section>
  )
}

export default function SettingsPage() {
  usePageTitle('Settings')
  const { user } = useSession()
  if (!user) return null
  return (
    <>
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Manage your profile, password and account.</p>
        </div>
      </div>
      <div className="stack" style={{ maxWidth: 720 }}>
        <ProfileForm user={user} />
        <EmailSection user={user} />
        <PasswordForm />
        <DangerZone />
      </div>
    </>
  )
}
