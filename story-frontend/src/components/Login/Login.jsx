import { TextField, InputAdornment, IconButton, Button } from '@mui/material';
import { useState } from 'react';
import { Visibility, VisibilityOff } from '@mui/icons-material';

import './Login.css';

/**
 * Login component that renders a login form with username and password fields.
 * The password field includes a visibility toggle to show or hide the entered password.
 */

function Login(){
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleClickShowPassword = () => setShowPassword((show) => !show);
    return (

    <div className="login-container">
        <h2>Login</h2>
        <form className="login-form"> 
            <TextField required id="username" label="Username" />
            <TextField 
                required 
                id="password" 
                label="Password" 
                // The type of the input field changes based on the showPassword state
                type={showPassword ? 'text' : 'password'} 
                value={password}
                // The value of the input field is controlled by the password state
                onChange={(e) => setPassword(e.target.value)}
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
            <Button type="submit" variant="contained">Login</Button>
        </form>
    </div>
    );

}

export default Login