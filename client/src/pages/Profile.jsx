import { API_BASE_URL } from "../services/api";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserRound, Mail, Building2, CalendarDays, ShieldCheck,
  Ticket, Clock3, CheckCircle2, AlertTriangle, Star,
  Activity, Pencil, LockKeyhole, ChevronLeft, ChevronRight,
  RefreshCw, BriefcaseBusiness, MessageSquare, Award,
  Users, X, Save, LogOut
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  getProfile,
  updateProfile,
  uploadAvatar,
  changePassword
} from "../services/profileService";
import "./Profile.css";

const PAGE_SIZE = 5;

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
};

const formatLabel = (value) =>
  String(value || "unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const number = (value) => Number(value || 0);

const getError = (error) =>
  error.response?.data?.message || "Something went wrong. Please try again.";

const Pagination = ({ page, total, onChange }) => {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (total <= PAGE_SIZE) return null;

  return (
    <div className="rf-profile-pagination">
      <span>
        Page {page} of {pages} · {total} records
      </span>
      <div>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
          Previous
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          aria-label="Next page"
        >
          Next
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

const Profile = () => {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activePanel, setActivePanel] = useState("overview");
  const [ticketPage, setTicketPage] = useState(1);
  const [activityPage, setActivityPage] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);
  const [qaPage, setQaPage] = useState(1);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editMessage, setEditMessage] = useState("");
  const [editError, setEditError] = useState("");
  const [form, setForm] = useState({ name: "", email: "" });
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState("");

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  const role = data?.profile?.role || user?.role || "customer";
  const profile = data?.profile || {};
  const stats = data?.stats || {};
  const tickets = data?.tickets || [];
  const activities = data?.activities || [];
  const reviews = data?.reviews || [];
  const qaEvaluations = data?.qaEvaluations || [];
  const agentPerformance = data?.agentPerformance || [];

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError("");
      const result = await getProfile();
      setData(result);
      setForm({
        name: result.profile?.name || "",
        email: result.profile?.email || ""
      });
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const statCards = useMemo(() => {
    if (role === "customer") {
      return [
        { label: "Total Tickets", value: stats.total_tickets, icon: Ticket },
        { label: "Resolved", value: stats.resolved_tickets, icon: CheckCircle2 },
        { label: "Open", value: stats.open_tickets, icon: Clock3 },
        { label: "Pending", value: stats.pending_tickets, icon: Activity }
      ];
    }

    if (role === "agent") {
      return [
        { label: "Assigned", value: stats.assigned_tickets, icon: Ticket },
        { label: "Resolved", value: stats.resolved_tickets, icon: CheckCircle2 },
        { label: "Pending", value: stats.pending_tickets, icon: Clock3 },
        { label: "Overdue", value: stats.overdue_tickets, icon: AlertTriangle }
      ];
    }

    return [
      { label: "Customers", value: stats.total_customers, icon: Users },
      { label: "Agents", value: stats.total_agents, icon: BriefcaseBusiness },
      { label: "Total Tickets", value: stats.total_tickets, icon: Ticket },
      { label: "Overdue", value: stats.overdue_tickets, icon: AlertTriangle }
    ];
  }, [role, stats]);

  const ticketRows = tickets.slice(
    (ticketPage - 1) * PAGE_SIZE,
    ticketPage * PAGE_SIZE
  );

  const activityRows = activities.slice(
    (activityPage - 1) * PAGE_SIZE,
    activityPage * PAGE_SIZE
  );

  const reviewRows = reviews.slice(
    (reviewPage - 1) * PAGE_SIZE,
    reviewPage * PAGE_SIZE
  );

  const qaRows = qaEvaluations.slice(
    (qaPage - 1) * PAGE_SIZE,
    qaPage * PAGE_SIZE
  );

  const priorityItems = [
    { label: "Critical", value: stats.critical_tickets, className: "critical" },
    { label: "High", value: stats.high_tickets, className: "high" },
    { label: "Medium", value: stats.medium_tickets, className: "medium" },
    { label: "Low", value: stats.low_tickets, className: "low" }
  ];

  const priorityTotal = priorityItems.reduce(
    (sum, item) => sum + number(item.value),
    0
  );

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setPhotoError("Choose a PNG or JPG image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Photo must be smaller than 5 MB.");
      event.target.value = "";
      return;
    }

    setPhotoUploading(true);
    setPhotoError("");

    try {
      const result = await uploadAvatar(file);
      updateUser(result.user);
      setData((previous) => ({
        ...previous,
        profile: { ...previous.profile, ...result.user }
      }));
    } catch (err) {
      setPhotoError(getError(err));
    } finally {
      setPhotoUploading(false);
      event.target.value = "";
    }
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setEditError("");
    setEditMessage("");

    try {
      const result = await updateProfile(form);
      updateUser(result.user);
      setData((previous) => ({
        ...previous,
        profile: { ...previous.profile, ...result.user }
      }));
      setEditing(false);
      setEditMessage("Profile updated successfully.");
    } catch (err) {
      setEditError(getError(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      setPasswordError("New password must contain at least 8 characters.");
      return;
    }

    setChangingPassword(true);

    try {
      const result = await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      setPasswordMessage(result.message || "Password changed successfully.");
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
      });
    } catch (err) {
      setPasswordError(getError(err));
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <main className="rf-profile-page">
        <div className="rf-profile-loading">
          <RefreshCw className="rf-profile-spin" size={24} />
          <span>Loading your profile...</span>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="rf-profile-page">
        <div className="rf-profile-error">
          <AlertTriangle size={24} />
          <h2>Unable to load profile</h2>
          <p>{error}</p>
          <button type="button" onClick={loadProfile}>Try again</button>
        </div>
      </main>
    );
  }

  const roleLabel = formatLabel(role);
  const roleEmoji = role === "admin" ? "🛡️" : role === "agent" ? "🎧" : "🌿";

  return (
    <main className="rf-profile-page">
      <section className="rf-profile-hero">
        <div className="rf-profile-hero-copy">
          <span className="rf-profile-eyebrow">
            <span /> ACCOUNT & WORKSPACE
          </span>
          <h1>My <em>Profile</em></h1>
          <p>Manage your personal information and track your workspace activity.</p>
        </div>
        <div className="rf-profile-hero-art" aria-hidden="true">
          <span className="rf-profile-art-leaf">✦</span>
          <span className="rf-profile-art-emoji">{roleEmoji}</span>
          <span className="rf-profile-art-orbit" />
        </div>
      </section>

      <section className="rf-profile-identity">
        <div className="rf-profile-avatar">
          {profile.avatar_url || user?.avatar_url ? (
            <img
              src={`${API_BASE_URL}${profile.avatar_url || user.avatar_url}`}
              alt="Profile"
            />
          ) : (
            <UserRound size={31} />
          )}
          <span className="rf-profile-avatar-status" />
        </div>
        <label className="rf-profile-photo-upload">
          {photoUploading ? "Uploading..." : "Change photo"}
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={handleAvatarUpload}
            disabled={photoUploading}
          />
        </label>
        <div className="rf-profile-identity-info">
          <h2>{profile.name || user?.name || "User"}</h2>
          <p><Mail size={14} /> {profile.email || user?.email}</p>
          <div className="rf-profile-identity-tags">
            <span><ShieldCheck size={13} /> {roleLabel}</span>
            <span><Building2 size={13} /> {profile.organization || "Workspace"}</span>
          </div>
        </div>
        <button
          className="rf-profile-edit-button"
          type="button"
          onClick={() => {
            setEditing((value) => !value);
            setEditError("");
            setEditMessage("");
          }}
        >
          {editing ? <X size={16} /> : <Pencil size={16} />}
          {editing ? "Cancel" : "Edit Profile"}
        </button>
        <button
          className="rf-profile-logout-button"
          type="button"
          onClick={handleLogout}
        >
          <LogOut size={16} />
          Logout
        </button>
      </section>

      {photoError && <p className="rf-profile-form-error">{photoError}</p>}
      {editMessage && <p className="rf-profile-success">{editMessage}</p>}

      {editing && (
        <section className="rf-profile-form-card">
          <div className="rf-profile-section-heading">
            <div><Pencil size={17} /><h3>Edit personal details</h3></div>
          </div>
          <form onSubmit={handleEditSubmit} className="rf-profile-form">
            <label>
              Full name
              <input
                value={form.name}
                maxLength={100}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </label>
            <label>
              Email address
              <input
                type="email"
                value={form.email}
                maxLength={150}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                required
              />
            </label>
            {editError && <p className="rf-profile-form-error">{editError}</p>}
            <button type="submit" disabled={saving}>
              <Save size={15} /> {saving ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </section>
      )}

      <nav className="rf-profile-tabs" aria-label="Profile sections">
        {[
          ["overview", "Overview"],
          ["activity", "Activity"],
          ["security", "Security"]
        ].map(([value, label]) => (
          <button
            type="button"
            key={value}
            className={activePanel === value ? "active" : ""}
            onClick={() => setActivePanel(value)}
          >
            {label}
          </button>
        ))}
      </nav>

      {activePanel === "overview" && (
        <>
          <section className="rf-profile-stats">
            {statCards.map((item) => {
              const Icon = item.icon;
              return (
                <article className="rf-profile-stat-card" key={item.label}>
                  <div className="rf-profile-stat-icon"><Icon size={19} /></div>
                  <div>
                    <span>{item.label}</span>
                    <strong>{number(item.value)}</strong>
                  </div>
                </article>
              );
            })}
          </section>

          <section className="rf-profile-overview-grid">
            <article className="rf-profile-card">
              <div className="rf-profile-section-heading">
                <div><UserRound size={17} /><h3>Personal information</h3></div>
              </div>
              <div className="rf-profile-details-grid">
                <div><span>Full name</span><strong>{profile.name || "—"}</strong></div>
                <div><span>Email address</span><strong>{profile.email || "—"}</strong></div>
                <div><span>Role</span><strong>{roleLabel}</strong></div>
                <div><span>Workspace</span><strong>{profile.organization || "—"}</strong></div>
                <div><span>Member since</span><strong>{formatDate(profile.created_at)}</strong></div>
                <div><span>Organization ID</span><strong>{profile.organization_slug || "—"}</strong></div>
              </div>
            </article>

            <article className="rf-profile-card rf-profile-priority-card">
              <div className="rf-profile-section-heading">
                <div><AlertTriangle size={17} /><h3>Ticket priority</h3></div>
              </div>
              {priorityTotal === 0 ? (
                <p className="rf-profile-empty">No ticket priority data available.</p>
              ) : (
                <>
                  <div className="rf-profile-priority-bar">
                    {priorityItems.map((item) => (
                      <span
                        key={item.label}
                        className={item.className}
                        style={{ width: `${(number(item.value) / priorityTotal) * 100}%` }}
                      />
                    ))}
                  </div>
                  <div className="rf-profile-priority-list">
                    {priorityItems.map((item) => (
                      <div key={item.label}>
                        <span><i className={item.className} />{item.label}</span>
                        <strong>{number(item.value)}</strong>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </article>
          </section>

          <section className="rf-profile-card rf-profile-table-card">
            <div className="rf-profile-section-heading">
              <div><Ticket size={17} /><h3>{role === "customer" ? "My ticket history" : role === "agent" ? "Assigned ticket history" : "Workspace ticket history"}</h3></div>
              <span className="rf-profile-count">{tickets.length} records</span>
            </div>
            {ticketRows.length === 0 ? (
              <p className="rf-profile-empty">No ticket history available yet.</p>
            ) : (
              <div className="rf-profile-table-wrap">
                <table className="rf-profile-table">
                  <thead>
                    <tr>
                      <th>Ticket</th>
                      {role !== "customer" && <th>Customer</th>}
                      {role !== "agent" && <th>Agent</th>}
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Created</th>
                      {role === "agent" && <th>QA</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {ticketRows.map((ticket) => (
                      <tr key={ticket.id}>
                        <td>
                          <strong>{ticket.subject || "Untitled ticket"}</strong>
                          <small>#{ticket.id}</small>
                        </td>
                        {role !== "customer" && <td>{ticket.customer_name || "—"}</td>}
                        {role !== "agent" && <td>{ticket.agent_name || "Unassigned"}</td>}
                        <td><span className={`rf-profile-pill priority-${ticket.priority}`}>{formatLabel(ticket.priority)}</span></td>
                        <td><span className={`rf-profile-pill status-${ticket.status}`}>{formatLabel(ticket.status)}</span></td>
                        <td>{formatDate(ticket.created_at)}</td>
                        {role === "agent" && <td>{ticket.qa_score == null ? "—" : `${ticket.qa_score}%`}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination page={ticketPage} total={tickets.length} onChange={setTicketPage} />
          </section>

          {role !== "customer" && (
            <section className="rf-profile-card">
              <div className="rf-profile-section-heading">
                <div><Star size={17} /><h3>Customer feedback</h3></div>
                <span className="rf-profile-count">{reviews.length} reviews</span>
              </div>
              {reviewRows.length === 0 ? (
                <p className="rf-profile-empty">No customer reviews available yet.</p>
              ) : (
                <div className="rf-profile-feedback-list">
                  {reviewRows.map((review) => (
                    <article className="rf-profile-feedback" key={review.id}>
                      <div className="rf-profile-feedback-top">
                        <strong>{review.subject || `Ticket #${review.ticket_id}`}</strong>
                        <span className="rf-profile-rating"><Star size={14} /> {review.rating}/5</span>
                      </div>
                      <p>{review.comment || "No written comment."}</p>
                      <small>{role === "admin" ? review.customer_name : "Customer"} · {formatDate(review.created_at)}</small>
                    </article>
                  ))}
                </div>
              )}
              <Pagination page={reviewPage} total={reviews.length} onChange={setReviewPage} />
            </section>
          )}

          {role !== "customer" && (
            <section className="rf-profile-card">
              <div className="rf-profile-section-heading">
                <div><Award size={17} /><h3>Quality assurance evaluations</h3></div>
                <span className="rf-profile-count">{qaEvaluations.length} evaluations</span>
              </div>
              {qaRows.length === 0 ? (
                <p className="rf-profile-empty">No QA evaluations available yet.</p>
              ) : (
                <div className="rf-profile-feedback-list">
                  {qaRows.map((evaluation) => (
                    <article className="rf-profile-feedback" key={evaluation.id}>
                      <div className="rf-profile-feedback-top">
                        <strong>{evaluation.subject || `Ticket #${evaluation.ticket_id}`}</strong>
                        <span className="rf-profile-qa-score">{evaluation.score}%</span>
                      </div>
                      <p>{evaluation.feedback || "No evaluation feedback provided."}</p>
                      <small>
                        {role === "admin" ? `Agent: ${evaluation.agent_name || "—"} · ` : ""}
                        Evaluated by {evaluation.evaluator_name || "Admin"} · {formatDate(evaluation.evaluated_at)}
                      </small>
                    </article>
                  ))}
                </div>
              )}
              <Pagination page={qaPage} total={qaEvaluations.length} onChange={setQaPage} />
            </section>
          )}

          {role === "admin" && (
            <section className="rf-profile-card rf-profile-table-card">
              <div className="rf-profile-section-heading">
                <div><BriefcaseBusiness size={17} /><h3>Agent performance</h3></div>
                <span className="rf-profile-count">{agentPerformance.length} agents</span>
              </div>
              {agentPerformance.length === 0 ? (
                <p className="rf-profile-empty">No agent performance data available.</p>
              ) : (
                <div className="rf-profile-table-wrap">
                  <table className="rf-profile-table">
                    <thead>
                      <tr><th>Agent</th><th>Assigned</th><th>Resolved</th><th>Customer rating</th><th>QA score</th></tr>
                    </thead>
                    <tbody>
                      {agentPerformance.map((agent) => (
                        <tr key={agent.id}>
                          <td><strong>{agent.name}</strong></td>
                          <td>{number(agent.assigned_tickets)}</td>
                          <td>{number(agent.resolved_tickets)}</td>
                          <td>{agent.average_rating == null ? "—" : `${agent.average_rating}/5`}</td>
                          <td>{agent.average_qa_score == null ? "—" : `${agent.average_qa_score}%`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {role === "customer" && (
            <section className="rf-profile-card">
              <div className="rf-profile-section-heading">
                <div><MessageSquare size={17} /><h3>My feedback and reviews</h3></div>
                <span className="rf-profile-count">{reviews.length} reviews</span>
              </div>
              {reviewRows.length === 0 ? (
                <p className="rf-profile-empty">You haven't submitted any feedback yet.</p>
              ) : (
                <div className="rf-profile-feedback-list">
                  {reviewRows.map((review) => (
                    <article className="rf-profile-feedback" key={review.id}>
                      <div className="rf-profile-feedback-top">
                        <strong>{review.subject || `Ticket #${review.ticket_id}`}</strong>
                        <span className="rf-profile-rating"><Star size={14} /> {review.rating}/5</span>
                      </div>
                      <p>{review.comment || "No written comment."}</p>
                      <small>Agent: {review.agent_name || "—"} · {formatDate(review.created_at)}</small>
                    </article>
                  ))}
                </div>
              )}
              <Pagination page={reviewPage} total={reviews.length} onChange={setReviewPage} />
            </section>
          )}
        </>
      )}

      {activePanel === "activity" && (
        <>
          <section className="rf-profile-card">
            <div className="rf-profile-section-heading">
              <div><Activity size={17} /><h3>Recent activity</h3></div>
              <span className="rf-profile-count">{activities.length} records</span>
            </div>
            {activityRows.length === 0 ? (
              <p className="rf-profile-empty">No recent activity available.</p>
            ) : (
              <div className="rf-profile-activity-list">
                {activityRows.map((activity, index) => (
                  <article className="rf-profile-activity-item" key={`${activity.type}-${activity.ticket_id}-${activity.created_at}-${index}`}>
                    <span className={`rf-profile-activity-icon ${activity.type}`}>
                      {activity.type === "qa" ? <Award size={16} /> : activity.type === "notification" ? <Activity size={16} /> : activity.type === "review" ? <Star size={16} /> : <MessageSquare size={16} />}
                    </span>
                    <div>
                      <strong>{formatLabel(activity.type)} {activity.ticket_id ? `· Ticket #${activity.ticket_id}` : ""}</strong>
                      <p>{activity.description || "Activity recorded."}</p>
                      {activity.subject && <small>{activity.subject}</small>}
                    </div>
                    <time>{formatDate(activity.created_at)}</time>
                  </article>
                ))}
              </div>
            )}
            <Pagination page={activityPage} total={activities.length} onChange={setActivityPage} />
          </section>
        </>
      )}

      {activePanel === "security" && (
        <section className="rf-profile-form-card rf-profile-security-card">
          <div className="rf-profile-section-heading">
            <div><LockKeyhole size={17} /><h3>Change password</h3></div>
          </div>
          <p className="rf-profile-security-note">
            Keep your account secure by using a strong password of at least 8 characters.
          </p>
          <form onSubmit={handlePasswordSubmit} className="rf-profile-form rf-profile-password-form">
            <label>
              Current password
              <input
                type="password"
                autoComplete="current-password"
                value={passwordForm.currentPassword}
                onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })}
                required
              />
            </label>
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={passwordForm.newPassword}
                onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })}
                required
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                value={passwordForm.confirmPassword}
                onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })}
                required
              />
            </label>
            {passwordError && <p className="rf-profile-form-error">{passwordError}</p>}
            {passwordMessage && <p className="rf-profile-success">{passwordMessage}</p>}
            <button type="submit" disabled={changingPassword}>
              <LockKeyhole size={15} />
              {changingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </section>
      )}

      <footer className="rf-profile-footer">
        <span><CalendarDays size={14} /> Member since {formatDate(profile.created_at)}</span>
        <span><ShieldCheck size={14} /> {roleLabel} account</span>
      </footer>
    </main>
  );
};

export default Profile;
