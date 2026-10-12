import { Button, Container, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

/**
 * Placeholder for the account creation page. Registration is not built yet, so this only tells
 * the visitor that and links back to the login page.
 */
function SignUp() {
  return (
    <Container maxWidth="sm" sx={{ textAlign: 'center', mt: 8 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Create account
      </Typography>
      <Typography color="text.secondary" gutterBottom>
        Account creation is coming soon. For now, ask a teammate for a demo account.
      </Typography>
      <Button component={RouterLink} to="/login" variant="contained" sx={{ mt: 2 }}>
        Go to log in
      </Button>
    </Container>
  )
}

export default SignUp
