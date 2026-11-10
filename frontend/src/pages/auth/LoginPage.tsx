import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useLoginMutation } from '@/api/endpoints'
import { useSetSession } from '@/features/auth/session'
import { errorMessage, statusOf } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { safeRedirect } from '@/lib/redirect'
import { compact, validateEmail } from '@/lib/validation'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Feedback'
import { PasswordField, TextField } from '@/components/ui/Field'

export default function LoginPage() {
  usePageTitle('Log in')
  const [params] = useSearchParams()
  const redirect = safeRedirect(params.get('redirect'))
  const navigate = useNavigate()
  const setSession = useSetSession()
  const [login, { isLoading }] = useLoginMutation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = compact({
      email: validateEmail(email.trim()),
      password: password ? undefined : 'Enter your password.',
    })
    setErrors(next)
    setFormError(null)
    if (Object.keys(next).length) return
    try {
      const user = await login({ email: email.trim(), password }).unwrap()
      setSession(user)
      navigate(redirect, { replace: true })
    } catch (err) {
      setFormError(statusOf(err) === 401 ? 'Wrong e-mail or password.' : errorMessage(err))
    }
  }

  const signupHref = params.get('redirect')
    ? `/signup?redirect=${encodeURIComponent(redirect)}`
    : '/signup'

  return (
    <div className="auth-page">
      <div className="card">
        <h1>Log in</h1>
        <form className="form" onSubmit={onSubmit} noValidate>
          {formError && <Alert tone="danger">{formError}</Alert>}
          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            required
          />
          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            required
          />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
          <Button type="submit" loading={isLoading} size="lg">
            Log in
          </Button>
        </form>
      </div>
      <p className="auth-page__footer">
        New to Contester? <Link to={signupHref}>Create an account</Link>
      </p>
    </div>
  )
}
