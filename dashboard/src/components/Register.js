import * as React from "react";
import { useNavigate, Link } from "react-router-dom";
import Button from "@mui/material/Button";
import CssBaseline from "@mui/material/CssBaseline";
import TextField from "@mui/material/TextField";
import Grid from "@mui/material/Grid";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Container from "@mui/material/Container";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import Alert from "@mui/material/Alert";
import axios from "axios";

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

export default function Register() {
  const [alert, setAlert] = React.useState({ st: false, msg: "" });
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const navigate = useNavigate();
  const { login, user } = useAuth();

  React.useEffect(() => {
    if (user) {
      navigate("/");
    }
  }, [navigate, user]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    const data = {
      username: (formData.get("Username") || "").toString().trim(),
      email: (formData.get("email") || "").toString().trim().toLowerCase(),
      password: (formData.get("password") || "").toString(),
    };

    if (!data.username || !data.email || !data.password) {
      setAlert({ st: true, msg: "Please fill in all details" });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      setAlert({ st: true, msg: "Please enter a valid email address" });
      return;
    }

    setAlert({ st: false, msg: "" });
    setIsSubmitting(true);

    try {
      const response = await axios.post(
        `${API_BASE_URL}/user/register`,
        data,
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 90000,
        }
      );

      if (!response.data.token) {
        throw new Error("The server did not return an authentication token");
      }

      await login(response.data.token);
    } catch (error) {
      const message = error.response?.data?.error
        || (error.code === "ECONNABORTED"
          ? "Registration timed out. Please try again."
          : error.request
            ? "Unable to reach the registration server. Please try again later."
            : error.message || "Something went wrong");
      setAlert({ st: true, msg: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ThemeProvider theme={defaultTheme}>
      <Container component="main" maxWidth="xs">
        <CssBaseline />
        <Box
          sx={{
            marginTop: 7,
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
            Open a TradeX Account
          </Typography>
          <Typography variant="body2" sx={{ color: "#64748b", mt: 0.5, mb: 1 }}>
            Sign up to start paper trading
          </Typography>
          <Box component="form" noValidate onSubmit={handleSubmit} sx={{ mt: 2, width: "100%" }}>
            {alert.st ? <Alert severity="error" sx={{ mb: 2 }}>{alert.msg}</Alert> : null}
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField autoComplete="given-name" name="Username" required fullWidth id="Username" label="Username" autoFocus />
              </Grid>
              <Grid item xs={12}>
                <TextField required fullWidth id="email" label="Email Address" name="email" autoComplete="email" />
              </Grid>
              <Grid item xs={12}>
                <TextField required fullWidth name="password" label="Password" type="password" id="password" autoComplete="new-password" />
              </Grid>
            </Grid>
            <Button
              type="submit"
              fullWidth
              variant="contained"
              disabled={isSubmitting}
              sx={{
                mt: 3,
                mb: 2,
                py: 1.3,
                fontWeight: 600,
                fontSize: "0.95rem",
                textTransform: "none",
                borderRadius: "6px",
                background: "#ff5722",
                boxShadow: "0 2px 4px rgba(255, 87, 34, 0.3)",
                "&:hover": {
                  background: "#ea580c",
                },
              }}
            >
              {isSubmitting ? "Creating Account..." : "Sign Up"}
            </Button>
            <Grid container justifyContent="center">
              <Grid item>
                <Link to="/login" style={{ color: "#387ed1", textDecoration: "none", fontWeight: 500, fontSize: "0.875rem" }}>
                  Already have an account? Sign in
                </Link>
              </Grid>
            </Grid>
          </Box>
        </Box>
      </Container>
    </ThemeProvider>
  );
}
