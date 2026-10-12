import { TextField, InputAdornment, IconButton, Button } from '@mui/material';
import { useState } from 'react';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { Link as RouterLink, useNavigate } from 'react-router';

import { useAuth } from '../../auth/useAuth';
import logo from '../../assets/logo.png';
import { login } from '../../services/api';
import './Login.css';

/**
 * Login component that renders a login form with username and password fields.
 * The password field includes a visibility toggle to show or hide the entered password.
 */

function Login(){
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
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

    <div className="login-container">
        <RouterLink to="/" aria-label="Back to home">
            <img src={logo} alt="ForkLore logo" className="login-logo" />
        </RouterLink>
        <h2>Login</h2>
        <form className="login-form" onSubmit={handleSubmit}>
            <TextField
                required
                id="username"
                label="Username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                disabled={isSubmitting}
            />
            <TextField 
                required 
                id="password" 
                label="Password" 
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
                                >
                                    {showPassword ? <VisibilityOff /> : <Visibility />}
                                </IconButton>
                            </InputAdornment>
                        ),
                    },
                }}
            />
            <Button type="submit" variant="contained" disabled={isSubmitting}>
                {isSubmitting ? 'Logging in...' : 'Login'}
            </Button>
            {error && <p role="alert">{error}</p>}
        </form>
    </div>
    );

}

export default Login