import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { TicketCheck, Building2, UserRound, Mail, Lock, ArrowRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./Login.css";

const OrganizationRegister = () => {
  const { registerOrganization } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    organizationName: "",
    name: "",
    email: "",
    password: ""
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await registerOrganization(form);
      navigate("/admin/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to create your organisation"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="rf-login-page">
      <section className="rf-welcome-panel">
        <div className="rf-brand">
          <div className="rf-brand-icon"><TicketCheck size={23} /></div>
          <span>ResolveFlow</span>
        </div>

        <div className="rf-welcome-content">
          <span className="rf-eyebrow">YOUR TEAM. ONE WORKSPACE. ✨</span>
          <h1>
            Bring your
            <br />
            team <span>together.</span>
          </h1>
          <p>
            Create your organisation workspace and manage customer support
            with your team in one place.
          </p>

          <div className="rf-feature-list">
            <div><span className="rf-feature-icon">🏢</span><span>Your own organisation workspace</span></div>
            <div><span className="rf-feature-icon">👥</span><span>Manage your support team</span></div>
            <div><span className="rf-feature-icon">🎯</span><span>Track tickets and service levels</span></div>
          </div>
        </div>

        <div className="rf-visual-area" aria-hidden="true">
          <div className="rf-orbit rf-orbit-one"></div>
          <div className="rf-orbit rf-orbit-two"></div>
          <div className="rf-visual-card rf-visual-main">
            <div className="rf-visual-card-top">
              <span className="rf-visual-icon"><Building2 size={20} /></span>
              <span className="rf-status-dot"></span>
            </div>
            <span className="rf-visual-label">Your workspace</span>
            <strong>Ready for your team!</strong>
            <div className="rf-progress-track"><span></span></div>
            <div className="rf-visual-bottom">
              <span>Organisation setup</span>
              <strong>↗ Let's begin</strong>
            </div>
          </div>
        </div>

        <div className="rf-welcome-footer">
          <span>Better support starts together</span>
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
            <span className="rf-eyebrow rf-blue-eyebrow">GET STARTED 🚀</span>
            <h2>Create your workspace</h2>
            <p>Register your organisation to get started.</p>
          </div>

          {error && <div className="rf-login-error">{error}</div>}

          <form className="rf-login-form" onSubmit={handleSubmit}>
            <label htmlFor="org-name">Organisation name</label>
            <input
              id="org-name"
              name="organizationName"
              value={form.organizationName}
              onChange={handleChange}
              placeholder="e.g. Acme Technologies"
              autoComplete="organization"
              required
            />

            <label htmlFor="org-admin-name">Your full name</label>
            <input
              id="org-admin-name"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Enter your name"
              autoComplete="name"
              required
            />

            <label htmlFor="org-email">Work email</label>
            <input
              id="org-email"
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="you@company.com"
              autoComplete="email"
              required
            />

            <label htmlFor="org-password">Password</label>
            <input
              id="org-password"
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Minimum 6 characters"
              minLength={6}
              autoComplete="new-password"
              required
            />

            <button
              type="submit"
              className="rf-signin-button"
              disabled={loading}
            >
              {loading ? "Creating workspace..." : "Create organisation"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="rf-register-prompt">
            Already have an account?
            <Link to="/login">Sign in</Link>
          </div>

          <p className="rf-access-note">
            You'll become the administrator of this organisation.
          </p>
        </div>
      </section>
    </main>
  );
};

export default OrganizationRegister;
