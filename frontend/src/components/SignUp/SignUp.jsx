import { Button, TextField } from '@mui/material'
import { useAuth } from '../../auth/useAuth'
import { useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'

import logo from '../../assets/logo.png'
import { createUser } from '../../services/api'
import './SignUp.css'

// Limits matching the server's
const MAX_USERNAME_LENGTH = 50
const MAX_EMAIL_LENGTH = 255
const MAX_PASSWORD_LENGTH = 72

/**
 * Account creation page. Collects a username, email and password (twice), creates the user on the
 * server, and then sends the new user to the login page.
 */
function SignUp() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const { setUser } = useAuth()

  // Called when the form is submitted. Checks the passwords match, creates the user, and goes to
  // the login page, or shows the error from the server
  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      const user = await createUser({ username, email, password })
      setUser(user)
      navigate('/')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to create the account. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="signup-container">
      <RouterLink to="/" aria-label="Back to home">
        <img src={logo} alt="ForkLore logo" className="signup-logo" />
      </RouterLink>
      <h2>Create account</h2>
      <form className="signup-form" onSubmit={handleSubmit}>
        <TextField
          required
          id="signup-username"
          label="Username"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          disabled={isSubmitting}
          slotProps={{ htmlInput: { maxLength: MAX_USERNAME_LENGTH } }}
        />
        <TextField
          required
          id="signup-email"
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={isSubmitting}
          slotProps={{ htmlInput: { maxLength: MAX_EMAIL_LENGTH } }}
        />
        <TextField
          required
          id="signup-password"
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={isSubmitting}
          slotProps={{ htmlInput: { maxLength: MAX_PASSWORD_LENGTH } }}
        />
        <TextField
          required
          id="signup-confirm-password"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          disabled={isSubmitting}
          slotProps={{ htmlInput: { maxLength: MAX_PASSWORD_LENGTH } }}
        />
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </Button>
        {error && <p role="alert">{error}</p>}
      </form>
      <p>
        Already have an account? <RouterLink to="/login">Log in</RouterLink>
      </p>
    </div>
  )
}

export default SignUp
