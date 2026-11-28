import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  TicketCheck, ArrowRight, Eye, EyeOff, UserRound,
  Mail, Building2, Lock, Sparkles
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./Login.css";

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    organizationSlug: "",
    password: "",
    confirmPassword: ""
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match. Please try again.");
      return;
    }

    setLoading(true);

    try {
      const { confirmPassword, ...registrationData } = form;
      await register(registrationData);
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to create your account."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="rf-login-page rf-customer-register-page">
      <section className="rf-welcome-panel rf-customer-welcome">
        <div className="rf-brand">
          <div className="rf-brand-icon"><TicketCheck size={23} /></div>
          <span>ResolveFlow</span>
        </div>

        <div className="rf-welcome-content">
          <span className="rf-eyebrow">WE'RE HERE TO HELP ✨</span>
          <h1>
            Your voice
            <br />
            <span>matters.</span>
          </h1>
          <p>
            Get the support you need, stay updated on your requests,
            and keep every conversation moving forward.
          </p>

          <div className="rf-feature-list">
            <div><span className="rf-feature-icon">🎫</span><span>Raise support tickets easily</span></div>
            <div><span className="rf-feature-icon">💬</span><span>Stay connected with your support team</span></div>
            <div><span className="rf-feature-icon">🚀</span><span>Track progress and get updates</span></div>
          </div>
        </div>

        <div className="rf-customer-photo-card">
          <span>💙</span>
          <div>
            <strong>Support that moves with you</strong>
            <small>One place for every request</small>
          </div>
        </div>

        <div className="rf-welcome-footer">
          <span>Better support starts with you</span>
          <span>✦</span>
        </div>
      </section>

      <section className="rf-form-panel rf-customer-form-panel">
        <div className="rf-form-wrap">
          <div className="rf-mobile-brand">
            <span className="rf-brand-icon"><TicketCheck size={21} /></span>
            <strong>ResolveFlow</strong>
          </div>

          <div className="rf-form-heading">
            <span className="rf-eyebrow rf-blue-eyebrow">JOIN RESOLVEFLOW 🎉</span>
            <h2>Create your account</h2>
            <p>Sign up to raise and track your support requests.</p>
          </div>

          {error && <div className="rf-login-error">{error}</div>}

          <form className="rf-login-form rf-customer-register-form" onSubmit={handleSubmit}>
            <label htmlFor="customer-name">Full name</label>
            <div className="rf-register-input-wrap">
              <UserRound size={17} />
              <input
                id="customer-name"
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter your full name"
                autoComplete="name"
                required
              />
            </div>

            <label htmlFor="customer-email">Email address</label>
            <div className="rf-register-input-wrap">
              <Mail size={17} />
              <input
                id="customer-email"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>

            <label htmlFor="customer-org">Organisation code <span>(optional)</span></label>
            <div className="rf-register-input-wrap">
              <Building2 size={17} />
              <input
                id="customer-org"
                type="text"
                name="organizationSlug"
                value={form.organizationSlug}
                onChange={handleChange}
                placeholder="e.g. acme-technologies"
              />
            </div>
            <small className="rf-register-hint">
              Leave blank to join the Legacy Workspace.
            </small>

            <label htmlFor="customer-password">Password</label>
            <div className="rf-register-input-wrap rf-register-password">
              <Lock size={17} />
              <input
                id="customer-password"
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                minLength={6}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <label htmlFor="customer-confirm-password">Confirm password</label>
            <div className="rf-register-input-wrap rf-register-password">
              <Lock size={17} />
              <input
                id="customer-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="Enter your password again"
                autoComplete="new-password"
                minLength={6}
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              >
                {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <button type="submit" className="rf-signin-button" disabled={loading}>
              {loading ? "Creating account..." : "Create customer account"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="rf-register-prompt">
            Already have an account?
            <Link to="/login">Sign in</Link>
          </div>

          <p className="rf-access-note">
            <Sparkles size={12} /> Your support journey starts here.
          </p>
        </div>
      </section>
    </main>
  );
};

export default Register;
