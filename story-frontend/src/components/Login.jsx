import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import './Login.css';

function Login(){
    return (
    
    <div>
        <h2>Login</h2>
        <form className="login-form"> 
            <TextField required id="outlined-required" label="Username" />
            <TextField required id="outlined-required" label="Password" type="password" />
            <Button type="submit" variant="contained">Login</Button>
        </form>
    </div>
    );

}

export default Login