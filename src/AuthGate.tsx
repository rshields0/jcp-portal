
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
    'checking' | 'approved' | 'pending' | 'error'
  >('checking')

  useEffect(() => {
    let cancelled = false

    async function checkAccess() {
      if (!session) {
        setAccessStatus('checking')
        return
      }

      try {
        const response = await fetch('/api/seasons')

        if (cancelled) return

        if (response.ok) {
          setAccessStatus('approved')
        } else if (response.status === 403) {
          setAccessStatus('pending')
        } else {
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

  if (session && accessStatus === 'pending') {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <img src={jcpLogo} alt="JCP Soccer" className="auth-logo" />
          <h1>Registration Received</h1>
          <p>
            Your email has been verified, but your JCP Portal account
            has not yet been approved by a league officer.
          </p>
          <p>
            You will be able to access the portal after your account
            has been reviewed and approved.
          </p>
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
