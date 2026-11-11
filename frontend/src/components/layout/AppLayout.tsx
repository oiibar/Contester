import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useLogoutMutation } from '@/api/endpoints'
import { useSession, useSetSession } from '@/features/auth/session'
import { errorMessage } from '@/lib/errors'
import { toast } from '@/lib/toast'
import { buttonClass } from '@/components/ui/buttonClass'
import { Toaster } from '@/components/ui/Toaster'

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/contests', label: 'Contests', end: false },
  { to: '/leaderboard', label: 'Leaderboard', end: false },
]

export const GITHUB_URL = 'https://github.com/oiibar/Contester'

function useLogout() {
  const [logout, { isLoading }] = useLogoutMutation()
  const setSession = useSetSession()
  const navigate = useNavigate()
  async function run() {
    try {
      await logout().unwrap()
    } catch (e) {
      // A 401 means the session is already gone, which is what we want.
      if ((e as { status?: unknown }).status !== 401) {
        toast.error(errorMessage(e))
        return
      }
    }
    setSession(null)
    toast.info('You have been logged out.')
    navigate('/')
  }
  return { run, isLoading }
}

function UserMenu() {
  const { user, isAdmin } = useSession()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const logout = useLogout()

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!user) return null
  const close = () => setOpen(false)
  return (
    <div className="user-menu" ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        className="user-menu__button"
        aria-expanded={open}
        aria-controls="user-menu-list"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="avatar" aria-hidden="true">
          {user.username.slice(0, 2)}
        </span>
        <span>{user.username}</span>
        <span className="sr-only">: account menu</span>
      </button>
      {open && (
        <ul id="user-menu-list" className="user-menu__list">
          <li className="user-menu__header muted">Signed in as {user.email}</li>
          <li>
            <Link className="user-menu__item" to={`/users/${user.username}`} onClick={close}>
              Profile
            </Link>
          </li>
          <li>
            <Link className="user-menu__item" to="/submissions" onClick={close}>
              Submissions
            </Link>
          </li>
          <li>
            <Link className="user-menu__item" to="/settings" onClick={close}>
              Settings
            </Link>
          </li>
          {isAdmin && (
            <li>
              <Link className="user-menu__item" to="/admin" onClick={close}>
                Admin
              </Link>
            </li>
          )}
          <li>
            <button
              type="button"
              className="user-menu__item"
              disabled={logout.isLoading}
              onClick={() => {
                close()
                void logout.run()
              }}
            >
              Log out
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}

function MobileNav({ onNavigate }: { onNavigate: () => void }) {
  const { user, isAdmin } = useSession()
  const logout = useLogout()
  return (
    <nav id="mobile-nav" className="mobile-nav" aria-label="Mobile">
      <ul>
        {NAV.map((n) => (
          <li key={n.to}>
            <NavLink className="nav-link" to={n.to} end={n.end} onClick={onNavigate}>
              {n.label}
            </NavLink>
          </li>
        ))}
      </ul>
      <hr />
      <ul>
        {user ? (
          <>
            <li>
              <NavLink className="nav-link" to={`/users/${user.username}`} onClick={onNavigate}>
                Profile
              </NavLink>
            </li>
            <li>
              <NavLink className="nav-link" to="/submissions" onClick={onNavigate}>
                Submissions
              </NavLink>
            </li>
            <li>
              <NavLink className="nav-link" to="/settings" onClick={onNavigate}>
                Settings
              </NavLink>
            </li>
            {isAdmin && (
              <li>
                <NavLink className="nav-link" to="/admin" onClick={onNavigate}>
                  Admin
                </NavLink>
              </li>
            )}
            <li>
              <button
                type="button"
                className="user-menu__item nav-link"
                onClick={() => {
                  onNavigate()
                  void logout.run()
                }}
              >
                Log out
              </button>
            </li>
          </>
        ) : (
          <>
            <li>
              <NavLink className="nav-link" to="/login" onClick={onNavigate}>
                Log in
              </NavLink>
            </li>
            <li>
              <NavLink className="nav-link" to="/signup" onClick={onNavigate}>
                Sign up
              </NavLink>
            </li>
          </>
        )}
      </ul>
    </nav>
  )
}

function GithubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}

export function AppLayout() {
  const { user, loading } = useSession()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const redirect = encodeURIComponent(location.pathname + location.search)
  const onAuthPage = ['/login', '/signup'].includes(location.pathname)

  return (
    <div className="app">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="header">
        <div className="container header__inner">
          <Link to="/" className="header__brand">
            <span className="header__logo" aria-hidden="true">
              {'</>'}
            </span>
            Contester
          </Link>
          <nav className="header__nav" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} className="nav-link" to={n.to} end={n.end}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="header__actions">
            {!loading && !user && (
              <div className="header__auth row">
                <Link
                  className={buttonClass('ghost', 'sm')}
                  to={onAuthPage ? '/login' : `/login?redirect=${redirect}`}
                >
                  Log in
                </Link>
                <Link className={buttonClass('primary', 'sm')} to="/signup">
                  Sign up
                </Link>
              </div>
            )}
            <UserMenu />
            <button
              type="button"
              className={buttonClass('ghost', 'sm', 'header__menu-toggle')}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? 'Close' : 'Menu'}
            </button>
          </div>
        </div>
      </header>
      {mobileOpen && <MobileNav onNavigate={() => setMobileOpen(false)} />}
      <main id="main" className="main" tabIndex={-1}>
        <div className="container">
          <Outlet />
        </div>
      </main>
      <footer className="footer">
        <div className="container footer__inner">
          <span>Contester</span>
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
            <GithubIcon />
            GitHub
          </a>
        </div>
      </footer>
      <Toaster />
    </div>
  )
}
