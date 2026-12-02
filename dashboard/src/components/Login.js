import * as React from "react";
import axios from "axios";
import { useNavigate, Link } from "react-router-dom";
import Button from "@mui/material/Button";
import CssBaseline from "@mui/material/CssBaseline";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import Alert from "@mui/material/Alert";
import { createTheme, ThemeProvider } from "@mui/material/styles";

import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL } from "../constants/api";

const defaultTheme = createTheme({
  palette: {
    primary: {
      main: "#387ed1",
    },
    secondary: {
      main: "#ff5722",
    },
  },
  typography: {
    fontFamily: "'Inter', -apple-system, sans-serif",
  },
});

export default function Login() {
  let [alert, setAlert] = React.useState({ st: false, msg: "" });
  const navigate = useNavigate();
  const { login, user } = useAuth();

  React.useEffect(() => {
    if (user) {
      navigate("/");
    }
  }, [user, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const data = {
      email: (formData.get("email") || "").toString().trim().toLowerCase(),
      password: (formData.get("password") || "").toString(),
    };
    axios
      .post(`${API_BASE_URL}/user/login`, data, {
        headers: {
          "Content-Type": "application/json",
        },
      })
      .then(async (res) => {
        await login(res.data.token);
      })
      .catch((error) => {
        if (error.response) {
          setAlert({ st: true, msg: error.response.data.error });
        } else if (error.request) {
          setAlert({ st: true, msg: "Network Error" });
        } else {
          setAlert({ st: true, msg: "Something Went Wrong" });
        }
      });
  };

  return (
    <ThemeProvider theme={defaultTheme}>
      <Container component="main" maxWidth="xs">
        <CssBaseline />
        <Box
          sx={{
            marginTop: 8,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            background: "#ffffff",
            padding: "36px 32px",
            borderRadius: "12px",
            border: "1px solid #e2e8f0",
            boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.08), 0 8px 10px -6px rgba(15, 23, 42, 0.04)",
          }}
        >
          <img src="tradex-icon.svg" alt="TradeX Logo" style={{ width: "52px", marginBottom: "16px" }} />
          <Typography component="h1" variant="h5" sx={{ fontWeight: 700, color: "#0f172a", letterSpacing: "-0.02em" }}>
            Login to TradeX
          </Typography>
          <Typography variant="body2" sx={{ color: "#64748b", mt: 0.5, mb: 2 }}>
            TradeX Trading Console
          </Typography>
          <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 1, width: "100%" }}>
            {alert.st === true ? <Alert severity="error" sx={{ mb: 2 }}>{alert.msg}</Alert> : null}
            <TextField margin="normal" required fullWidth id="email" label="Email Address" name="email" autoComplete="email" autoFocus />
            <TextField margin="normal" required fullWidth name="password" label="Password" type="password" id="password" autoComplete="current-password" />
            <Button
              type="submit"
              fullWidth
              variant="contained"
              sx={{
                mt: 3,
                mb: 2,
                py: 1.3,
                fontWeight: 600,
                fontSize: "0.95rem",
                textTransform: "none",
                borderRadius: "6px",
                background: "#387ed1",
                boxShadow: "0 2px 4px rgba(56, 126, 209, 0.3)",
                "&:hover": {
                  background: "#2563eb",
                },
              }}
            >
              Sign In
            </Button>
            <Grid container justifyContent="center">
              <Grid item>
                <Link to="/register" style={{ color: "#387ed1", textDecoration: "none", fontWeight: 500, fontSize: "0.875rem" }}>
                  {"Don't have an account? Sign Up"}
                </Link>
              </Grid>
            </Grid>
          </Box>
        </Box>
      </Container>
    </ThemeProvider>
  );
}
