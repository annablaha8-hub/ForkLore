import { Alert, Button, TextField } from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'

import { createUser } from '../../services/api'
import AuthLayout from '../AuthLayout/AuthLayout'
import HelpButton from '../HelpButton/HelpButton'
import HelpContent from '../HelpDialog/HelpContent.jsx'
import HelpDialog from '../HelpDialog/HelpDialog'
import { HELP_CONTENT } from '../HelpDialog/helpContent'

// Limits matching the server's
const MAX_USERNAME_LENGTH = 50
const MAX_EMAIL_LENGTH = 255
const MAX_PASSWORD_LENGTH = 72

/**
 * Account creation page. Collects a username, email and password (twice), creates the user on the
 * server, then sends the new user to the login page to receive an access token.
 */
function SignUp() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const navigate = useNavigate()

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
      await createUser({ username, email, password })
      navigate('/login')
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
    <AuthLayout
      title="Create account"
      subtitle="Start writing branching stories in minutes."
      footer={<>Already have an account? <RouterLink to="/login">Log in</RouterLink></>}
      actions={<HelpButton onClick={() => setIsHelpOpen(true)} />}
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        <TextField
          required
          fullWidth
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
          fullWidth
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
          fullWidth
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
          fullWidth
          id="signup-confirm-password"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          disabled={isSubmitting}
          slotProps={{ htmlInput: { maxLength: MAX_PASSWORD_LENGTH } }}
        />
        {error && <Alert severity="error">{error}</Alert>}
        <Button type="submit" variant="contained" size="large" fullWidth disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </Button>
      </form>
      <HelpDialog
        open={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        title="Create account"
      >
        <HelpContent content={HELP_CONTENT.signUp} />
      </HelpDialog>
    </AuthLayout>
  )
}

export default SignUp
