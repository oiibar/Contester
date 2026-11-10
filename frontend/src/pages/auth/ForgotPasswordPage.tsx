import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { useForgotPasswordMutation } from '@/api/endpoints'
import { errorMessage } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { validateEmail } from '@/lib/validation'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'

export default function ForgotPasswordPage() {
  usePageTitle('Forgot password')
  const [forgot, { isLoading }] = useForgotPasswordMutation()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const err = validateEmail(email.trim())
    setError(err)
    setFormError(null)
    if (err) return
    try {
      await forgot({ email: email.trim() }).unwrap()
      setSent(true)
    } catch (e2) {
      setFormError(errorMessage(e2))
    }
  }

  return (
    <div className="auth-page">
      <div className="card">
        <h1>Reset your password</h1>
        {sent ? (
          <Alert tone="success">
            If an account exists for {email.trim()}, we&apos;ve sent a link to reset the password.
            The link is valid for one hour.
          </Alert>
        ) : (
          <form className="form" onSubmit={onSubmit} noValidate>
            <p className="muted">Enter your e-mail and we&apos;ll send you a reset link.</p>
            {formError && <Alert tone="danger">{formError}</Alert>}
            <TextField
              label="E-mail"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={error}
              required
            />
            <Button type="submit" loading={isLoading} size="lg">
              Send reset link
            </Button>
          </form>
        )}
      </div>
      <p className="auth-page__footer">
        <Link to="/login">Back to log in</Link>
      </p>
    </div>
  )
}
