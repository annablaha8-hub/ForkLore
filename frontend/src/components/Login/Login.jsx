import { Alert, Button, IconButton, InputAdornment, TextField } from '@mui/material';
import { useState } from 'react';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { Link as RouterLink, useNavigate } from 'react-router';

import { useAuth } from '../../auth/useAuth';
import { login } from '../../services/api';
import AuthLayout from '../AuthLayout/AuthLayout';
import HelpButton from '../HelpButton/HelpButton'
import HelpContent from '../HelpDialog/HelpContent.jsx'
import HelpDialog from '../HelpDialog/HelpDialog'
import { HELP_CONTENT } from '../HelpDialog/helpContent'

/**
 * Login component that renders a login form with username and password fields.
 * The password field includes a visibility toggle to show or hide the entered password.
 */
function Login() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [isHelpOpen, setIsHelpOpen] = useState(false)
    const { setUser } = useAuth();
    const navigate = useNavigate();

    const handleClickShowPassword = () => setShowPassword((show) => !show);

    // this is called when the login form is submitted, and calls the login API with the entered username and password.
    // Then is sets the user in the auth context and navigates to the home page
    const handleSubmit = async (event) => {
        event.preventDefault();
        setError('');
        setIsSubmitting(true);

        try {
            const user = await login({ username, password });
            setUser(user);
            navigate('/');

        } catch (requestError) {
            setError(
                requestError instanceof Error
                    ? requestError.message
                    : 'Unable to log in. Please try again.',
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AuthLayout
            title="Log in"
            subtitle="Welcome back to ForkLore."
            footer={<>New to ForkLore? <RouterLink to="/signup">Create an account</RouterLink></>}
            actions={<HelpButton onClick={() => setIsHelpOpen(true)} />}
        >
            <form className="form-stack" onSubmit={handleSubmit}>
                <TextField
                    required
                    fullWidth
                    id="username"
                    label="Username"
                    autoComplete="username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    disabled={isSubmitting}
                />
                <TextField
                    required
                    fullWidth
                    id="password"
                    label="Password"
                    autoComplete="current-password"
                    // The type of the input field changes based on the showPassword state
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    // The value of the input field is controlled by the password state
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isSubmitting}
                    // The slotProps.input.endAdornment contains the icon button for toggling password visibility
                    slotProps={{
                        input: {
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        aria-label="toggle password visibility"
                                        onClick={handleClickShowPassword}
                                        // Prevent the default action to avoid losing focus on the input field
                                        onMouseDown={(e) => e.preventDefault()}
                                        edge="end"
                                        size="small"
                                    >
                                        {showPassword
                                            ? <VisibilityOff fontSize="small" />
                                            : <Visibility fontSize="small" />}
                                    </IconButton>
                                </InputAdornment>
                            ),
                        },
                    }}
                />
                {error && <Alert severity="error">{error}</Alert>}
                <Button type="submit" variant="contained" size="large" fullWidth disabled={isSubmitting}>
                    {isSubmitting ? 'Logging in...' : 'Log in'}
                </Button>
            </form>
            <HelpDialog
                open={isHelpOpen}
                onClose={() => setIsHelpOpen(false)}
                title="Log in"
            >
                <HelpContent content={HELP_CONTENT.login} />
            </HelpDialog>
        </AuthLayout>
    );
}

export default Login;
