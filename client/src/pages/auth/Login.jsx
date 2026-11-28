import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  UserRound,
  Headset,
  ShieldCheck,
  ArrowRight,
  TicketCheck,
  Clock3,
  ChartNoAxesCombined
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./Login.css";

const roles = [
  {
    id: "customer",
    label: "Customer",
    description: "Raise and track tickets",
    icon: UserRound
  },
  {
    id: "agent",
    label: "Agent",
    description: "Resolve customer issues",
    icon: Headset
  },
  {
    id: "admin",
    label: "Admin",
    description: "Manage your support team",
    icon: ShieldCheck
  }
];

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState("customer");
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    email: "",
    password: ""
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await login(form);

      if (result.user.role === "customer") {
        navigate("/dashboard");
      } else if (result.user.role === "agent") {
        navigate("/agent/dashboard");
      } else if (result.user.role === "admin") {
        navigate("/admin/dashboard");
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "Unable to login. Please check your details."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="rf-login-page">
      <section className="rf-welcome-panel">
        <div className="rf-brand">
          <div className="rf-brand-icon">
            <TicketCheck size={23} />
          </div>
          <span>ResolveFlow</span>
        </div>

        <div className="rf-welcome-content">
          <span className="rf-eyebrow">SUPPORT MADE SIMPLE ✨</span>
          <h1>
            Every issue has
            <br />
            a <span>way forward.</span>
          </h1>

          <div className="rf-feature-list">
            <div>
              <span className="rf-feature-icon"><TicketCheck size={18} /></span>
              <span>Smart ticket management</span>
            </div>
            <div>
              <span className="rf-feature-icon"><Clock3 size={18} /></span>
              <span>Stay on top of every SLA</span>
            </div>
            <div>
              <span className="rf-feature-icon"><ChartNoAxesCombined size={18} /></span>
              <span>Clear support insights</span>
            </div>
          </div>
        </div>

        <div className="rf-visual-area" aria-hidden="true">
          <div className="rf-orbit rf-orbit-one"></div>
          <div className="rf-orbit rf-orbit-two"></div>

          <div className="rf-visual-card rf-visual-main">
            <div className="rf-visual-card-top">
              <span className="rf-visual-icon"><TicketCheck size={20} /></span>
              <span className="rf-status-dot"></span>
            </div>
            <span className="rf-visual-label">Support overview</span>
            <strong>All moving forward!</strong>
            <div className="rf-progress-track">
              <span></span>
            </div>
            <div className="rf-visual-bottom">
              <span>Tickets resolved</span>
              <strong>↗ On track</strong>
            </div>
          </div>

          <div className="rf-floating-card rf-floating-one">
            <span>💬</span>
            <div>
              <strong>New request</strong>
              <small>Ready for review</small>
            </div>
          </div>

          <div className="rf-floating-card rf-floating-two">
            <span>🎯</span>
            <div>
              <strong>Team focus</strong>
              <small>Working together</small>
            </div>
          </div>
        </div>

        <div className="rf-welcome-footer">
          <span>Made for better support experiences</span>
          <span>✦</span>
        </div>
      </section>

      <section className="rf-form-panel">
        <div className="rf-form-wrap">
          <div className="rf-mobile-brand">
            <span className="rf-brand-icon"><TicketCheck size={21} /></span>
            <strong>ResolveFlow</strong>
          </div>

          <div className="rf-form-heading">
            <span className="rf-eyebrow rf-blue-eyebrow">WELCOME BACK 👋</span>
          </div>

          <div className="rf-role-heading">Continue as</div>

          <div className="rf-role-options">
            {roles.map((role) => {
              const Icon = role.icon;
              const active = selectedRole === role.id;

              return (
                <button
                  type="button"
                  key={role.id}
                  className={`rf-role-option ${active ? "active" : ""}`}
                  onClick={() => setSelectedRole(role.id)}
                  aria-pressed={active}
                >
                  <Icon size={20} />
                  <span>{role.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rf-role-description">
            {roles.find((role) => role.id === selectedRole)?.description}
          </div>

          {error && <div className="rf-login-error">{error}</div>}

          <form className="rf-login-form" onSubmit={handleSubmit}>
            <label htmlFor="rf-email">Email address</label>
            <input
              id="rf-email"
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />

            <div className="rf-password-label">
              <label htmlFor="rf-password">Password</label>
            </div>
            <div className="rf-password-wrap">
              <input
                id="rf-password"
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="rf-password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button
              type="submit"
              className="rf-signin-button"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          {selectedRole === "customer" && (
            <div className="rf-register-prompt">
              New to ResolveFlow?
              <Link to="/register">Create a customer account</Link>
            </div>
          )}

          {selectedRole === "admin" && (
            <div className="rf-register-prompt">
              Managing support for a company?
              <Link to="/register-organization">Register your organisation</Link>
            </div>
          )}

          <p className="rf-access-note">
            Your account permissions determine which workspace you can access.
          </p>
        </div>
      </section>
    </main>
  );
};

export default Login;
