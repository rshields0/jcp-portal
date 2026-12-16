
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { authClient } from './auth-client'
import jcpLogo from './assets/jcp-logo.jpg'
import './AuthGate.css'

type AuthGateProps = {
  children: ReactNode
}

type AuthMode = 'login' | 'register'

export default function AuthGate({ children }: AuthGateProps) {
  const { data: session, isPending, refetch } = authClient.useSession()

  const [mode, setMode] = useState<AuthMode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [accessStatus, setAccessStatus] = useState<
    | 'checking'
    | 'approved'
    | 'pending'
    | 'inactive'
    | 'rejected'
    | 'suspended'
    | 'restricted'
    | 'error'
  >('checking')

  useEffect(() => {
    let cancelled = false

    async function checkAccess() {
      if (!session) {
        setAccessStatus('checking')
        return
      }

      try {
        // /api/me reports account approval, login status, and roles separately.
        // /api/seasons is officer-only, so it cannot be used to determine
        // whether a non-officer account is still awaiting approval.
        const response = await fetch('/api/me')
        const result = await response.json() as {
          success?: boolean
          code?: string
          error?: string
          user?: { roles?: string[] }
        }

        if (cancelled) return

        if (response.ok && result.success && result.user) {
  const allowedRoles = [
    'league_officer',
    'area_rep',
    'head_coach',
    'assistant_coach',
    'compliance_admin',
    'compliance_reviewer',
    'person',
  ]

  const hasPortalAccess = result.user.roles?.some(role =>
    allowedRoles.includes(role)
  )

  setAccessStatus(hasPortalAccess ? 'approved' : 'restricted')
  return
}

        switch (result.code) {
          case 'PENDING_APPROVAL':
            setAccessStatus('pending')
            break
          case 'LOGIN_DEACTIVATED':
            setAccessStatus('inactive')
            break
          case 'ACCOUNT_REJECTED':
            setAccessStatus('rejected')
            break
          case 'ACCOUNT_SUSPENDED':
            setAccessStatus('suspended')
            break
          case 'ROLE_ACCESS_RESTRICTED':
            setAccessStatus('restricted')
            break
          default:
            setAccessStatus('error')
        }
      } catch {
        if (!cancelled) setAccessStatus('error')
      }
    }

    if (!isPending) {
      void checkAccess()
    }

    return () => {
      cancelled = true
    }
  }, [session, isPending])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')

    try {
      if (mode === 'register') {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        })

        if (result.error) {
          throw new Error(result.error.message || 'Unable to register.')
        }

        setMessage(
          'Your registration was submitted. Please check your email for a verification link. Your account will require league officer approval before you can access the portal.'
        )
        setMode('login')
        setPassword('')
      } else {
        const result = await authClient.signIn.email({
          email: email.trim(),
          password,
        })

        if (result.error) {
          throw new Error(result.error.message || 'Unable to sign in.')
        }

        await refetch()
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong.'
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleSignOut() {
    await authClient.signOut()
    setAccessStatus('checking')
    setMode('login')
    setMessage('')
    setError('')
  }

  if (isPending || (session && accessStatus === 'checking')) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <img src={jcpLogo} alt="JCP Soccer" className="auth-logo" />
          <p>Checking your account...</p>
        </div>
      </div>
    )
  }

  if (session && accessStatus === 'approved') {
    return (
      <>
        <div className="auth-user-bar">
          <span>Signed in as {session.user.name}</span>
          <button onClick={handleSignOut}>Sign Out</button>
        </div>
        {children}
      </>
    )
  }

  if (
    session &&
    (
      accessStatus === 'pending' ||
      accessStatus === 'inactive' ||
      accessStatus === 'rejected' ||
      accessStatus === 'suspended' ||
      accessStatus === 'restricted'
    )
  ) {
    const accessMessages = {
      pending: {
        title: 'Registration Received',
        paragraphs: [
          'Your email has been verified, but your JCP Portal account has not yet been approved by a league officer.',
          'You will be able to access the portal after your account has been reviewed and approved.',
        ],
      },
      inactive: {
        title: 'Portal Login Deactivated',
        paragraphs: [
          'Your JCP Portal login has been deactivated. Your People Directory profile and league assignments have not been changed.',
          'Please contact a league officer if you believe this is an error.',
        ],
      },
      rejected: {
        title: 'Registration Not Approved',
        paragraphs: [
          'Your JCP Portal registration was not approved.',
          'Please contact a league officer if you need more information or believe this decision was made in error.',
        ],
      },
      suspended: {
        title: 'Account Suspended',
        paragraphs: [
          'Your JCP Portal account has been suspended.',
          'Please contact a league officer for assistance.',
        ],
      },
      restricted: {
        title: 'Account Approved',
        paragraphs: [
          'Your JCP Portal account is approved and active.',
          'The current portal administration area is available only to league officers. Your account has not been given administrative permissions.',
        ],
      },
    } as const

    const currentMessage = accessMessages[accessStatus]

    return (
      <div className="auth-page">
        <div className="auth-card">
          <img src={jcpLogo} alt="JCP Soccer" className="auth-logo" />
          <h1>{currentMessage.title}</h1>
          {currentMessage.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <button className="auth-secondary" onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
      </div>
    )
  }

  if (session && accessStatus === 'error') {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <img src={jcpLogo} alt="JCP Soccer" className="auth-logo" />
          <h1>Unable to Check Access</h1>
          <p>
            We couldn't verify your JCP Portal permissions. Please try
            again.
          </p>
          <button
            className="auth-primary"
            onClick={() => window.location.reload()}
          >
            Try Again
          </button>
          <button className="auth-secondary" onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <img src={jcpLogo} alt="JCP Soccer" className="auth-logo" />

        <h1>JCP SOCCER</h1>
        <p className="auth-subtitle">COACH & ADMINISTRATOR PORTAL</p>

        <div className="auth-tabs">
          <button
            className={mode === 'login' ? 'active' : ''}
            onClick={() => {
              setMode('login')
              setError('')
              setMessage('')
            }}
          >
            Sign In
          </button>
          <button
            className={mode === 'register' ? 'active' : ''}
            onClick={() => {
              setMode('register')
              setError('')
              setMessage('')
            }}
          >
            Register
          </button>
        </div>

        <h2>{mode === 'login' ? 'Welcome Back' : 'Create an Account'}</h2>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <label>
              Full Name
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                autoComplete="name"
                placeholder="Your full name"
              />
            </label>
          )}

          <label>
            Email Address
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              placeholder="At least 8 characters"
            />
          </label>

          {error && <div className="auth-error">{error}</div>}
          {message && <div className="auth-message">{message}</div>}

          <button className="auth-primary" type="submit" disabled={busy}>
            {busy
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <p className="auth-footer">
          JCP Soccer League
          <br />
          Building Better Players, Coaches, and Communities
        </p>
      </div>
    </div>
  )
}
