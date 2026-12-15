
import "./App.css";
import { useState } from "react";
import Register from "./pages/Register";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import AdminDashboard from "./pages/AdminDashboard";

function App() {
  const [page, setPage] = useState("home");

if (page === "register") {
  return <Register />;
}
if (page === "login") {
  return (
    <Login
      onLogin={(user) => {
        if (user.role === "admin") {
          setPage("admin-dashboard");
        } else {
          setPage("dashboard");
        }
      }}
    />
  );
}

if (page === "dashboard") {
  return <Dashboard />;
}
if (page === "admin-dashboard") {
  return <AdminDashboard />;
}
  return (
    <div className="app">
      {/* Navigation Bar */}
      <nav className="navbar">
        <div className="logo">
          <span className="logo-icon">⚖</span>
          SmartGrievance
        </div>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#about">About</a>
          <a href="#features">Features</a>
        </div>

        <div className="nav-buttons">
          <button
  className="login-btn"
  onClick={() => setPage("login")}
>
  Login
</button>
          <button
  className="register-btn"
  onClick={() => setPage("register")}
>
  Register
</button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="hero" id="home">
        <div className="hero-content">
          <span className="tagline">
            DIGITAL PUBLIC SERVICE PLATFORM
          </span>

          <h1>
            Your Voice Matters.
            <br />
            <span>We Make It Heard.</span>
          </h1>

          <p>
            A smarter and faster way to submit, manage,
            and track public grievances. Our platform
            helps connect citizens with the right
            departments.
          </p>

          <div className="hero-buttons">
            <button className="primary-btn">
              Submit a Grievance
            </button>
            <button className="secondary-btn">
              Track Complaint
            </button>
          </div>

          <div className="hero-stats">
            <div>
              <h3>24/7</h3>
              <p>Online Access</p>
            </div>
            <div>
              <h3>AI</h3>
              <p>Smart Classification</p>
            </div>
            <div>
              <h3>100%</h3>
              <p>Digital Tracking</p>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="illustration-card">
            <div className="illustration-icon">📋</div>
            <h2>Grievance Submitted</h2>
            <p>Your complaint is in the system.</p>
            <div className="status">
              <span></span>
              Under Review
            </div>
            <div className="progress">
              <div></div>
            </div>
            <small>Complaint tracking made easy</small>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section className="about" id="about">
        <span className="section-label">ABOUT OUR SYSTEM</span>
        <h2>Making grievance management simple</h2>
        <p>
          SmartGrievance is a digital platform designed
          to make complaint submission and tracking
          easier. It uses AI-assisted classification
          to help route complaints to the appropriate
          department.
        </p>
      </section>

      {/* Features Section */}
      <section className="features" id="features">
        <span className="section-label">OUR FEATURES</span>
        <h2>Everything you need in one place</h2>

        <div className="feature-grid">
          <div className="feature-card">
            <div className="feature-icon">📝</div>
            <h3>Easy Submission</h3>
            <p>
              Submit complaints online with a simple
              and user-friendly form.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">🤖</div>
            <h3>AI Classification</h3>
            <p>
              Automatically classify complaints
              by category and priority.
            </p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">📍</div>
            <h3>Track Progress</h3>
            <p>
              Follow your complaint status and
              view its progress.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer>
        <h3>SmartGrievance</h3>
        <p>Technology for better public services.</p>
        <p>© 2026 SmartGrievance. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default App;