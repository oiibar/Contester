import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useResetPasswordMutation } from '@/api/endpoints'
import { useSetSession } from '@/features/auth/session'
import { errorMessage, fieldErrors } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { toast } from '@/lib/toast'
import { compact, validatePassword } from '@/lib/validation'
import { Button } from '@/components/ui/Button'
import { Alert, EmptyState } from '@/components/ui/Feedback'
import { PasswordField } from '@/components/ui/Field'
import { buttonClass } from '@/components/ui/buttonClass'

export default function ResetPasswordPage() {
  usePageTitle('Choose a new password')
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const navigate = useNavigate()
  const setSession = useSetSession()
  const [reset, { isLoading }] = useResetPasswordMutation()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  if (!token) {
    return (
      <EmptyState
        icon="🔑"
        title="This reset link is incomplete"
        action={
          <Link className={buttonClass('primary')} to="/forgot-password">
            Request a new link
          </Link>
        }
      >
        <p>Open the link from the e-mail again, or request a new one.</p>
      </EmptyState>
    )
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = compact({
      password: validatePassword(password),
      confirm: confirm === password ? undefined : 'Passwords do not match.',
    })
    setErrors(next)
    setFormError(null)
    if (Object.keys(next).length) return
    try {
      await reset({ token, password }).unwrap()
      // Resetting revokes every session, including this browser's.
      setSession(null)
      toast.success('Password changed. Log in with your new password.')
      navigate('/login', { replace: true })
    } catch (err) {
      const fields = fieldErrors(err)
      if (fields.password) setErrors(fields)
      else setFormError(errorMessage(err))
    }
  }

  return (
    <div className="auth-page">
      <div className="card">
        <h1>Choose a new password</h1>
        <form className="form" onSubmit={onSubmit} noValidate>
          {formError && (
            <Alert tone="danger" action={<Link to="/forgot-password">Request a new link</Link>}>
              {formError}
            </Alert>
          )}
          <PasswordField
            label="New password"
            autoComplete="new-password"
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            hint="At least 8 characters with a letter and a digit."
            required
          />
          <PasswordField
            label="Confirm new password"
            autoComplete="new-password"
            maxLength={128}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={errors.confirm}
            required
          />
          <Button type="submit" loading={isLoading} size="lg">
            Set password
          </Button>
        </form>
      </div>
    </div>
  )
}
