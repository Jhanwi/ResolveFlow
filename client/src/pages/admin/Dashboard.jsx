import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  Ticket, Clock3, AlertTriangle, CheckCircle2,
  Activity, CalendarDays, ArrowUpRight, Users,
  ShieldCheck, Star, TrendingUp, MessageSquare,
  RefreshCw
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell,
  BarChart, Bar
} from "recharts";
import { getDashboard, getQaEvaluations } from "../../services/adminService";
import "./Dashboard.css";

const statusColors = {
  open: "#d18b62",
  in_progress: "#789783",
  waiting_for_customer: "#c6a66b",
  resolved: "#527b63",
  closed: "#c7d0c8"
};

const priorityColors = {
  urgent: "#a94f3e",
  critical: "#a94f3e",
  high: "#d18b62",
  medium: "#c6a66b",
  low: "#789783"
};

const labelize = value =>
  String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, letter => letter.toUpperCase());

const shortDate = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short"
      });
};

const Dashboard = () => {
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [qaData, setQaData] = useState(null);
  const [period, setPeriod] = useState("7");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");
      const dashboardRequest = await getDashboard();
      setData(dashboardRequest);

      try {
        const qaResult = await getQaEvaluations();
        setQaData(qaResult);
      } catch (qaError) {
        console.error("QA data unavailable:", qaError);
        setQaData(null);
      }
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Unable to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const stats = data?.stats || {};
  const qaSummary = qaData?.summary || {};
  const qaScore = Math.min(
    100,
    Math.max(0, Number(qaSummary.average_score) || 0)
  );
  const qaEvaluationCount = Number(qaSummary.evaluation_count) || 0;


  const volumeData = useMemo(() => {
    const rows = data?.volumeData || [];
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - Number(period) + 1);

    return rows
      .filter(item => new Date(item.date) >= cutoff)
      .map(item => ({
        ...item,
        dateLabel: shortDate(item.date),
        created: Number(item.created || 0)
      }));
  }, [data, period]);

  const statusData = useMemo(() =>
    (data?.statusData || []).map(item => ({
      ...item,
      label: labelize(item.status),
      count: Number(item.count || 0),
      color: statusColors[item.status] || "#aeb9ae"
    })),
    [data]
  );

  const priorityData = useMemo(() =>
    (data?.priorityData || []).map(item => ({
      ...item,
      label: labelize(item.priority),
      count: Number(item.count || 0),
      fill: priorityColors[item.priority] || "#91a994"
    })),
    [data]
  );


  if (loading) {
    return (
      <div className="rf-analytics-loading">
        <Activity size={25} />
        <p>Preparing your support insights...</p>
      </div>
    );
  }

  return (
    <main className="rf-analytics">
      <header className="rf-analytics-header">
        <div>
          <span className="rf-analytics-eyebrow">
            <span /> SUPPORT OPERATIONS
          </span>
          <h1>
            Your support, <em>in focus.</em>
          </h1>
          <p>
            Hello {user?.name?.split(" ")[0] || "Admin"} — here's how your
            support team is doing.
          </p>
        </div>

        <div className="rf-header-art" aria-hidden="true">
          <img
            src="/images/support-team.svg"
            alt=""
            className="rf-header-illustration"
          />
          <span className="rf-header-spark">✳</span>
        </div>

        <div className="rf-header-date">
          <CalendarDays size={15} />
          {new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short"
          })}
          <button
            type="button"
            onClick={loadDashboard}
            title="Refresh dashboard"
            aria-label="Refresh dashboard"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </header>

      {error && (
        <div className="rf-analytics-error">
          <AlertTriangle size={17} />
          {error}
        </div>
      )}


      <section className="rf-dashboard-layout">
        <div className="rf-dashboard-main">
          <article className="rf-qa-card">
          <div className="rf-qa-card-heading">
            <div>
              <span className="rf-analytics-eyebrow">QUALITY ASSURANCE</span>
              <h2>🎯 QA this week</h2>
              <p>Average quality score across evaluated tickets</p>
            </div>
            <ShieldCheck size={22} />
          </div>

          <div className="rf-qa-score-content">
            <div
              className="rf-qa-gauge"
              role="img"
              aria-label={`Weekly QA average score ${qaScore} percent`}
            >
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  className="rf-qa-gauge-track"
                  cx="50"
                  cy="50"
                  r="42"
                />
                <circle
                  className="rf-qa-gauge-value"
                  cx="50"
                  cy="50"
                  r="42"
                  style={{
                    strokeDasharray: `${qaScore * 2.639} 263.9`
                  }}
                />
              </svg>
              <div className="rf-qa-gauge-label">
                <strong>{qaScore}%</strong>
                <span>Team score</span>
              </div>
            </div>

            <div className="rf-qa-score-details">
              <strong>{qaEvaluationCount}</strong>
              <span>Tickets evaluated this week</span>
              <small>
                {qaEvaluationCount
                  ? "Based on recorded QA evaluations"
                  : "No QA evaluations recorded yet"}
              </small>
            </div>
          </div>
        </article>
        </div>

        <div className="rf-dashboard-side">
          <article className="rf-analytics-card rf-status-card">
          <div className="rf-analytics-card-heading">
            <div>
              <span className="rf-analytics-eyebrow">CURRENT QUEUE</span>
              <h2>📊 Ticket distribution</h2>
              <p>Where your support requests stand</p>
            </div>
            <span className="rf-analytics-heading-icon">📊</span>
          </div>

          <div className="rf-status-layout">
            <div className="rf-status-donut">
              {statusData.length === 0 ? (
                <div className="rf-analytics-empty">
                  <Ticket size={25} />
                  <span>No tickets yet</span>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={190}>
                    <PieChart>
                      <Pie
                        data={statusData}
                        dataKey="count"
                        nameKey="label"
                        innerRadius={55}
                        outerRadius={79}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {statusData.map(item => (
                          <Cell key={item.status} fill={item.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="rf-status-center">
                    <strong>{stats.totalTickets ?? 0}</strong>
                    <span>Total tickets</span>
                  </div>
                </>
              )}
            </div>

            <div className="rf-status-legend">
              {statusData.map(item => (
                <div className="rf-status-legend-item" key={item.status}>
                  <span style={{ background: item.color }} />
                  <label>{item.label}</label>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </article>
          <article className="rf-analytics-card rf-sla-card">
          <div className="rf-analytics-card-heading">
            <div>
              <span className="rf-analytics-eyebrow">SERVICE LEVEL</span>
              <h2>🛡️ SLA watch</h2>
              <p>Requests that need attention</p>
            </div>
            <span className="rf-analytics-heading-icon">🛡️</span>
          </div>

          <div className="rf-sla-watch">
            <div className="rf-sla-item rf-sla-overdue">
              <span className="rf-sla-symbol">
                <AlertTriangle size={18} />
              </span>
              <div>
                <strong>{stats.slaOverdue ?? 0}</strong>
                <span>Overdue tickets</span>
              </div>
              <small>Past deadline</small>
            </div>
            <div className="rf-sla-item rf-sla-upcoming">
              <span className="rf-sla-symbol">
                <Clock3 size={18} />
              </span>
              <div>
                <strong>{stats.slaApproaching ?? 0}</strong>
                <span>Due within 24 hours</span>
              </div>
              <small>Upcoming</small>
            </div>
          </div>

          <Link to="/admin/breaches" className="rf-analytics-link">
            Review SLA breaches <ArrowUpRight size={14} />
          </Link>
        </article>
        </div>
      </section>

      <section className="rf-feedback-row">
        <article className="rf-analytics-card rf-feedback-card">
          <div className="rf-analytics-card-heading">
            <div>
              <span className="rf-analytics-eyebrow">CUSTOMER EXPERIENCE</span>
              <h2>💬 Customer feedback</h2>
              <p>What customers think about your support</p>
            </div>
            <span className="rf-analytics-heading-icon">💬</span>
          </div>

          <div className="rf-rating-summary">
            <div className="rf-rating-number">
              <strong>
                {Number(stats.averageRating || 0).toFixed(1)}
              </strong>
              <span>/ 5</span>
            </div>
            <div>
              <div className="rf-rating-stars" aria-label={`${stats.averageRating || 0} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map(star => (
                  <Star
                    key={star}
                    size={14}
                    fill={star <= Math.round(Number(stats.averageRating || 0)) ? "#d18b62" : "none"}
                    color="#d18b62"
                  />
                ))}
              </div>
              <small>Based on {stats.reviewCount ?? 0} reviews</small>
            </div>
          </div>

          {(data?.recentFeedback || []).length === 0 ? (
            <div className="rf-feedback-empty">
              <MessageSquare size={22} />
              <span>No customer reviews yet</span>
            </div>
          ) : (
            <div className="rf-feedback-list">
              {data.recentFeedback.map(review => (
                <div className="rf-feedback-item" key={review.id}>
                  <div className="rf-feedback-top">
                    <strong>{review.customer_name}</strong>
                    <span>
                      {"★".repeat(Number(review.rating || 0))}
                      <small>{shortDate(review.created_at)}</small>
                    </span>
                  </div>
                  <p>{review.comment || "No written comment provided."}</p>
                </div>
              ))}
            </div>
          )}

          <Link to="/admin/customers" className="rf-analytics-link">
            View customers <ArrowUpRight size={14} />
          </Link>
        </article>
      </section>

      <footer className="rf-analytics-footer">
        <span><ShieldCheck size={14} /> Organisation data is private to this workspace</span>
        <span><TrendingUp size={14} /> Insights update when you refresh</span>
      </footer>
    </main>
  );
};

export default Dashboard;
