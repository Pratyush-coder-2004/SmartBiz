import { useState } from "react";
import { loginUser, registerUser } from "../services/api";

function Login({ onLoginSuccess }) {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("Administrator");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const switchMode = (registerMode) => {
    setIsRegisterMode(registerMode);
    setError("");
    setPassword("");
    setConfirmPassword("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError("Please enter both email and password.");
      return;
    }

    if (isRegisterMode) {
      if (!name.trim()) {
        setError("Please enter your full name.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }

      try {
        setLoading(true);
        const res = await registerUser({
          name: name.trim(),
          email: normalizedEmail,
          password,
          role,
        });
        const createdUser = res.data.data;
        localStorage.setItem("smartbiz_user", JSON.stringify(createdUser));
        onLoginSuccess(createdUser);
      } catch (err) {
        if (!err.response) {
          setError("Cannot reach the server. Check your connection and try again.");
        } else {
          setError(err.response.data?.message || "Unable to create account.");
        }
      } finally {
        setLoading(false);
      }
    } else {
      try {
        setLoading(true);
        const res = await loginUser({ email: normalizedEmail, password });
        const loggedInUser = res.data.data;
        localStorage.setItem("smartbiz_user", JSON.stringify(loggedInUser));
        onLoginSuccess(loggedInUser);
      } catch (err) {
        if (!err.response) {
          setError("Cannot reach the server. Check your connection and try again.");
        } else if (err.response.status === 404) {
          setError("The login service is unavailable. Please try again later.");
        } else if (err.response.status === 503) {
          setError("The server is temporarily unavailable. Please try again later.");
        } else {
          setError(err.response.data?.message || "Invalid email or password.");
        }
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">
            <img src="/smartbiz-logo.jpg" alt="SmartBiz logo" />
          </div>
          <h2>SmartBiz</h2>
          <p>
            {isRegisterMode
              ? "Create a new account to manage your business"
              : "Sign in to your existing account"}
          </p>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${!isRegisterMode ? "active" : ""}`}
            onClick={() => switchMode(false)}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-tab ${isRegisterMode ? "active" : ""}`}
            onClick={() => switchMode(true)}
          >
            Create Account
          </button>
        </div>

        {error && <div className="dashboard-error">{error}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          {isRegisterMode && (
            <div className="product-field">
              <label>Full Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                required
              />
            </div>
          )}

          <div className="product-field">
            <label>Email Address *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="product-field">
            <label>Password *</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                isRegisterMode ? "Create a password (min 6 chars)" : "Enter your password"
              }
              required
            />
          </div>

          {isRegisterMode && (
            <>
              <div className="product-field">
                <label>Confirm Password *</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  required
                />
              </div>

              <div className="product-field">
                <label>Account Role *</label>
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="Administrator">Administrator (Full Access)</option>
                  <option value="Staff">Staff (Billing, Customers & Invoices)</option>
                </select>
              </div>
            </>
          )}

          <button
            type="submit"
            className="primary-button login-submit"
            disabled={loading}
          >
            {loading
              ? isRegisterMode
                ? "Creating Account..."
                : "Signing In..."
              : isRegisterMode
              ? "Create Account"
              : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Login;