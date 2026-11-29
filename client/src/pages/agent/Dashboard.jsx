import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  Ticket, Clock3, AlertTriangle, CheckCircle2,
  Activity, CalendarDays, ArrowUpRight, RefreshCw
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell,
  BarChart, Bar
} from "recharts";
import { getAgentTickets } from "../../services/agentService";
import "./../admin/Dashboard.css";
import "./AgentDashboard.css";

const statusColors = {
  open: "#d18b62",
  assigned: "#8c9bd8",
  in_progress: "#789783",
  waiting_for_customer: "#c6a66b",
  resolved: "#527b63",
  closed: "#c7d0c8"
};

const priorityColors = {
  critical: "#a94f3e",
  urgent: "#a94f3e",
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
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTickets = async () => {
    try {
      setLoading(true);
      setError("");
      const result = await getAgentTickets();
      setTickets(result.tickets || []);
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
    loadTickets();
  }, []);

  const pending = tickets.filter(t => t.status !== "resolved" && t.status !== "closed");
  const resolved = tickets.filter(t => t.status === "resolved" || t.status === "closed");
  const critical = pending.filter(t => ["critical", "urgent"].includes(t.priority));

  const now = Date.now();
  const overdue = pending.filter(t =>
    t.resolution_due_at &&
    new Date(t.resolution_due_at).getTime() < now
  );

  const atRisk = pending.filter(t => {
    if (!t.resolution_due_at) return false;
    const due = new Date(t.resolution_due_at).getTime();
    return due >= now && due <= now + 24 * 60 * 60 * 1000;
  });

  const volumeData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - i);

      const next = new Date(date);
      next.setDate(next.getDate() + 1);

      const created = tickets.filter(t => {
        const value = new Date(t.created_at).getTime();
        return value >= date.getTime() && value < next.getTime();
      }).length;

      days.push({
        dateLabel: date.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        created
      });
    }
    return days;
  }, [tickets]);

  const statusData = useMemo(() => {
    const statuses = ["open", "assigned", "in_progress", "waiting_for_customer", "resolved", "closed"];
    return statuses
      .map(status => ({
        status,
        label: labelize(status),
        count: tickets.filter(t => t.status === status).length,
        color: statusColors[status]
      }))
      .filter(item => item.count > 0);
  }, [tickets]);

  const priorityData = useMemo(() => {
    return ["critical", "high", "medium", "low"].map(priority => ({
      label: labelize(priority),
      count: tickets.filter(t => t.priority === priority).length,
      fill: priorityColors[priority]
    }));
  }, [tickets]);

  const recentTickets = [...tickets]
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    .slice(0, 5);

  if (loading) {
    return (
      <div className="rf-analytics-loading">
        <Activity size={25} />
        <p>Preparing your workspace...</p>
      </div>
    );
  }

  return (
    <main className="rf-analytics rf-agent-dashboard">
      <header className="rf-analytics-header">
        <div>
          <span className="rf-analytics-eyebrow">
            <span /> AGENT WORKSPACE
          </span>
          <h1>
            Your work, <em>in focus.</em>
          </h1>
          <p>
            Hello {user?.name?.split(" ")[0] || "Agent"} — here's your ticket
            workload and service performance.
          </p>
        </div>

        <div className="rf-header-art" aria-hidden="true">
          <span className="rf-header-emoji">🎧</span>
          <span className="rf-header-spark">✳</span>
          <span className="rf-header-plant">✦</span>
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
            onClick={loadTickets}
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

      <section className="rf-analytics-metrics">
        <article className="rf-analytics-metric peach">
          <div className="rf-analytics-metric-top">
            Assigned tickets
            <span className="rf-analytics-metric-icon"><Ticket size={16} /></span>
          </div>
          <strong>{tickets.length}</strong>
          <small>Total tickets assigned to you</small>
        </article>

        <article className="rf-analytics-metric sage">
          <div className="rf-analytics-metric-top">
            Pending work
            <span className="rf-analytics-metric-icon"><Clock3 size={16} /></span>
          </div>
          <strong>{pending.length}</strong>
          <small>Tickets requiring action</small>
        </article>

        <article className="rf-analytics-metric cream">
          <div className="rf-analytics-metric-top">
            Resolved tickets
            <span className="rf-analytics-metric-icon"><CheckCircle2 size={16} /></span>
          </div>
          <strong>{resolved.length}</strong>
          <small>Resolved or closed by workflow</small>
        </article>

        <article className="rf-analytics-metric rose">
          <div className="rf-analytics-metric-top">
            Critical priority
            <span className="rf-analytics-metric-icon"><AlertTriangle size={16} /></span>
          </div>
          <strong>{critical.length}</strong>
          <small>High-attention pending tickets</small>
        </article>
      </section>

      <section className="rf-analytics-grid rf-agent-chart-grid">
        <article className="rf-analytics-card rf-volume-card">
          <div className="rf-analytics-card-heading">
            <div>
              <span className="rf-analytics-eyebrow">WORKLOAD ACTIVITY</span>
              <h2>Ticket activity</h2>
              <p>Tickets assigned to you, by creation date</p>
            </div>
            <span className="rf-analytics-heading-icon"><Activity size={17} /></span>
          </div>

          <div className="rf-volume-summary">
            <strong>{tickets.length}</strong>
            <span>total assigned tickets</span>
          </div>

          {tickets.length === 0 ? (
            <div className="rf-analytics-empty">No ticket activity available yet</div>
          ) : (
            <div className="rf-volume-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={volumeData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="agentVolumeGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#789783" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#789783" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0eb" />
                  <XAxis dataKey="dateLabel" tick={{ fill: "#89948b", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "#89948b", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="created" name="Tickets" stroke="#789783" strokeWidth={2.5} fill="url(#agentVolumeGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        <article className="rf-analytics-card rf-status-card">
          <div className="rf-analytics-card-heading">
            <div>
              <span className="rf-analytics-eyebrow">CURRENT WORKLOAD</span>
              <h2>Ticket status</h2>
              <p>Distribution of your assigned tickets</p>
            </div>
            <span className="rf-analytics-heading-icon">◉</span>
          </div>

          {tickets.length === 0 ? (
            <div className="rf-analytics-empty">No assigned tickets to display</div>
          ) : (
            <div className="rf-status-layout">
              <div className="rf-status-donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusData} dataKey="count" nameKey="label" innerRadius={48} outerRadius={69} paddingAngle={3}>
                      {statusData.map(item => (
                        <Cell key={item.status} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="rf-status-center">
                  <strong>{tickets.length}</strong>
                  <span>Tickets</span>
                </div>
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
          )}
        </article>

        <article className="rf-analytics-card">
          <div className="rf-analytics-card-heading">
            <div>
              <span className="rf-analytics-eyebrow">PRIORITY OVERVIEW</span>
              <h2>Ticket priorities</h2>
              <p>Understand where to focus your attention</p>
            </div>
            <span className="rf-analytics-heading-icon">▥</span>
          </div>

          <div className="rf-priority-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData} margin={{ top: 8, right: 5, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0eb" />
                <XAxis dataKey="label" tick={{ fill: "#89948b", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "#89948b", fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" name="Tickets" radius={[6, 6, 0, 0]}>
                  {priorityData.map(item => (
                    <Cell key={item.label} fill={item.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="rf-analytics-card rf-agent-sla-card">
          <div className="rf-analytics-card-heading">
            <div>
              <span className="rf-analytics-eyebrow">SERVICE LEVEL</span>
              <h2>SLA watch</h2>
              <p>Deadlines that need your attention</p>
            </div>
            <span className="rf-analytics-heading-icon">🛡️</span>
          </div>

          <div className="rf-sla-watch">
            <div className="rf-sla-item rf-sla-overdue">
              <span className="rf-sla-symbol"><AlertTriangle size={17} /></span>
              <div>
                <strong>{overdue.length}</strong>
                <span>Overdue resolution deadlines</span>
              </div>
              <small>Overdue</small>
            </div>
            <div className="rf-sla-item rf-sla-upcoming">
              <span className="rf-sla-symbol"><Clock3 size={17} /></span>
              <div>
                <strong>{atRisk.length}</strong>
                <span>Due within 24 hours</span>
              </div>
              <small>Upcoming</small>
            </div>
          </div>

          <Link to="/agent/tickets" className="rf-analytics-link">
            Review my tickets <ArrowUpRight size={14} />
          </Link>
        </article>
      </section>

      <section className="rf-analytics-card rf-agent-recent-card">
        <div className="rf-analytics-card-heading">
          <div>
            <span className="rf-analytics-eyebrow">YOUR WORK QUEUE</span>
            <h2>Recently updated tickets</h2>
            <p>Your latest assigned ticket activity</p>
          </div>
          <Link to="/agent/tickets" className="rf-analytics-link">
            View all tickets <ArrowUpRight size={14} />
          </Link>
        </div>

        {recentTickets.length === 0 ? (
          <div className="rf-analytics-empty">
            <Ticket size={24} />
            No tickets are currently assigned to you
          </div>
        ) : (
          <div className="rf-agent-recent-list">
            {recentTickets.map(ticket => (
              <Link to={`/agent/tickets/${ticket.id}`} className="rf-agent-recent-row" key={ticket.id}>
                <div className="rf-agent-recent-main">
                  <strong>#{ticket.id} · {ticket.subject}</strong>
                  <span>{ticket.customer_name} · Updated {shortDate(ticket.updated_at)}</span>
                </div>
                <span className={`rf-agent-priority priority-${ticket.priority}`}>
                  {labelize(ticket.priority)}
                </span>
                <span className={`rf-agent-status status-${ticket.status}`}>
                  {labelize(ticket.status)}
                </span>
                <ArrowUpRight size={15} />
              </Link>
            ))}
          </div>
        )}
      </section>

      <footer className="rf-analytics-footer">
        <span><CheckCircle2 size={14} /> Your assigned-ticket data is private to this workspace</span>
        <span><RefreshCw size={14} /> Refresh to update your workload insights</span>
      </footer>
    </main>
  );
};

export default Dashboard;
