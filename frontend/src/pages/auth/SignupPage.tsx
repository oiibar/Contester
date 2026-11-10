import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useRegisterMutation } from '@/api/endpoints'
import { useSetSession } from '@/features/auth/session'
import { errorMessage, fieldErrors } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { safeRedirect } from '@/lib/redirect'
import { toast } from '@/lib/toast'
import { compact, validateEmail, validatePassword, validateUsername } from '@/lib/validation'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Feedback'
import { PasswordField, TextField } from '@/components/ui/Field'

export default function SignupPage() {
  usePageTitle('Sign up')
  const [params] = useSearchParams()
  const redirect = safeRedirect(params.get('redirect'))
  const navigate = useNavigate()
  const setSession = useSetSession()
  const [register, { isLoading }] = useRegisterMutation()
  const [form, setForm] = useState({ email: '', username: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const next = compact({
      email: validateEmail(form.email.trim()),
      username: validateUsername(form.username.trim()),
      password: validatePassword(form.password),
      confirm: form.confirm === form.password ? undefined : 'Passwords do not match.',
    })
    setErrors(next)
    setFormError(null)
    if (Object.keys(next).length) return
    try {
      const user = await register({
        email: form.email.trim(),
        username: form.username.trim(),
        password: form.password,
      }).unwrap()
      setSession(user)
      toast.success('Welcome to Contester! Check your inbox to verify your e-mail.')
      navigate(redirect, { replace: true })
    } catch (err) {
      const fields = fieldErrors(err)
      if (Object.keys(fields).length) setErrors(fields)
      else setFormError(errorMessage(err))
    }
  }

  return (
    <div className="auth-page">
      <div className="card">
        <h1>Create an account</h1>
        <form className="form" onSubmit={onSubmit} noValidate>
          {formError && <Alert tone="danger">{formError}</Alert>}
          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            maxLength={254}
            value={form.email}
            onChange={set('email')}
            error={errors.email}
            required
          />
          <TextField
            label="Username"
            autoComplete="username"
            maxLength={20}
            value={form.username}
            onChange={set('username')}
            error={errors.username}
            hint="3–20 characters: letters, digits and underscores."
            required
          />
          <PasswordField
            label="Password"
            autoComplete="new-password"
            maxLength={128}
            value={form.password}
            onChange={set('password')}
            error={errors.password}
            hint="At least 8 characters with a letter and a digit."
            required
          />
          <PasswordField
            label="Confirm password"
            autoComplete="new-password"
            maxLength={128}
            value={form.confirm}
            onChange={set('confirm')}
            error={errors.confirm}
            required
          />
          <Button type="submit" loading={isLoading} size="lg">
            Sign up
          </Button>
        </form>
      </div>
      <p className="auth-page__footer">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  )
}
