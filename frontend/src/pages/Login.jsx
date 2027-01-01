
import { useEffect, useState } from "react";
import "./Login.css";

function Login({ onLogin })  {
  const [formData, setFormData] = useState({
    identifier: "",
    password: "",
    otp: ""
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [otpRequested, setOtpRequested] = useState(false);
  const [phoneLoginEnabled, setPhoneLoginEnabled] = useState(null);

  useEffect(() => {
    let active = true;

    fetch("http://localhost:5000/api/auth/phone-login-status")
      .then((response) => response.json())
      .then((data) => {
        if (active) {
          setPhoneLoginEnabled(Boolean(data.enabled));
        }
      })
      .catch(() => {
        if (active) {
          setPhoneLoginEnabled(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const requestOtp = async () => {
    const response = await fetch("http://localhost:5000/api/auth/login/send-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: formData.identifier })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Unable to send OTP");
    }
    setOtpRequested(true);
    setMessage(data.message);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      if (otpRequested) {
        const response = await fetch("http://localhost:5000/api/auth/login/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: formData.identifier,
            otp: formData.otp
          })
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "OTP verification failed");
        }

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        setMessage("Login successful!");
        onLogin?.(data.user);
      } else if (formData.identifier.includes("@")) {
        const response = await fetch("http://localhost:5000/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifier: formData.identifier,
            password: formData.password
          })
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Login failed");
        }

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        setMessage("Login successful!");
        onLogin?.(data.user);
      } else if (phoneLoginEnabled) {
        await requestOtp();
      } else {
        throw new Error("Phone login is not configured on the server");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setMessage("");
    setLoading(true);
    try {
      await requestOtp();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleChangePhone = () => {
    setOtpRequested(false);
    setFormData({ ...formData, otp: "" });
    setMessage("");
  };

  const isEmailLogin = formData.identifier.includes("@");

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-icon">🔐</div>

        <h1>Welcome Back</h1>
        <p>Login to your SmartGrievance account</p>

        <form onSubmit={handleSubmit}>
          <label>
            {otpRequested
              ? "Phone Number"
              : "Email Address or Phone Number"}
          </label>
          <input
            type="text"
            name="identifier"
            placeholder={
              otpRequested
                ? "Enter your phone number"
                : "Enter your email or phone number"
            }
            value={formData.identifier}
            onChange={handleChange}
            readOnly={otpRequested}
            required
          />

          {otpRequested ? (
            <>
              <label>One-Time Password</label>
              <input
                type="text"
                name="otp"
                placeholder="Enter the 6-digit OTP"
                value={formData.otp}
                onChange={handleChange}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                required
              />
            </>
          ) : isEmailLogin ? (
            <>
              <label>Password</label>
              <input
                type="password"
                name="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </>
          ) : null}

          {phoneLoginEnabled === false && !isEmailLogin && !otpRequested && (
            <p className="login-setup-message" role="status">
              Phone OTP login needs Twilio credentials in the backend configuration.
              Add them to backend/.env and restart the backend to enable SMS delivery.
            </p>
          )}

          {message && (
            <p
              className={`login-message${phoneLoginEnabled === false && !isEmailLogin ? " login-message-error" : ""}`}
              role="status"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || (!isEmailLogin && !otpRequested && phoneLoginEnabled !== true)}
          >
            {loading
              ? otpRequested
                ? "Verifying..."
                : isEmailLogin
                  ? "Logging in..."
                  : "Sending OTP..."
              : otpRequested
                ? "Verify OTP and Login"
                : isEmailLogin
                  ? "Login"
                  : phoneLoginEnabled
                    ? "Send OTP"
                    : "Phone Login Setup Required"}
          </button>
          {otpRequested && (
            <>
              <button type="button" onClick={handleResendOtp} disabled={loading}>
                Resend OTP
              </button>
              <button type="button" onClick={handleChangePhone} disabled={loading}>
                Use a different phone number
              </button>
            </>
          )}
        </form>

        <p className="register-link">
          Don't have an account?{" "}
          <a href="/register">Register</a>
        </p>
      </div>
    </div>
  );
}

export default Login;