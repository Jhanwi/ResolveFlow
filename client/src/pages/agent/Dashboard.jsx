
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  Ticket, Clock3, AlertTriangle, CheckCircle2, RefreshCw,
  ArrowUpRight, Users, Sparkles, CalendarClock, CircleDot
} from "lucide-react";
import { getAgentTickets } from "../../services/agentService";
import "./AgentDashboard.css";

const isDone = t => ["resolved", "closed"].includes(t.status);
const labelize = v => String(v || "").replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());

const dueTime = value => {
  if (!value) return "No SLA deadline";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Deadline unavailable";
  const remaining = date.getTime() - Date.now();
  if (remaining < 0) return "Overdue";
  if (remaining < 3600000) return `Due in ${Math.max(1, Math.ceil(remaining / 60000))}m`;
  if (remaining < 86400000) return `Due in ${Math.ceil(remaining / 3600000)}h`;
  return `Due ${date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
};

export default function Dashboard() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const loadTickets = async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      const result = await getAgentTickets();
      setTickets(result.tickets || []);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || "Unable to load your assigned tickets.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadTickets(); }, []);

  const active = tickets.filter(t => !isDone(t));
  const resolved = tickets.filter(isDone);
  const urgent = active.filter(t => ["critical", "urgent", "high"].includes(t.priority));
  const overdue = active.filter(t =>
    t.resolution_due_at && new Date(t.resolution_due_at).getTime() < Date.now()
  );
  const dueSoon = active.filter(t => {
    if (!t.resolution_due_at) return false;
    const due = new Date(t.resolution_due_at).getTime();
    return due >= Date.now() && due <= Date.now() + 86400000;
  });

  const queue = useMemo(() => {
    let items = [...active];
    if (filter === "urgent") items = items.filter(t => ["critical", "urgent", "high"].includes(t.priority));
    if (filter === "overdue") items = items.filter(t =>
      t.resolution_due_at && new Date(t.resolution_due_at).getTime() < Date.now()
    );
    const rank = v => ({ critical: 0, urgent: 0, high: 1, medium: 2, low: 3 }[v] ?? 4);
    return items.sort((a, b) =>
      rank(a.priority) - rank(b.priority) ||
      (new Date(a.resolution_due_at || "9999-12-31") - new Date(b.resolution_due_at || "9999-12-31"))
    ).slice(0, 6);
  }, [active, filter]);

  if (loading) return <div className="rf-agent-home-loading"><Sparkles size={22} />Preparing your support desk...</div>;

  return (
    <div className="rf-agent-home">
      <section className="rf-agent-welcome">
        <div>
          <span className="rf-agent-kicker"><Sparkles size={13} /> YOUR SUPPORT DESK</span>
          <h1>Welcome back, {user?.name?.split(" ")[0] || "Agent"}.</h1>
          <p>Here’s what needs your attention today. Let’s keep every customer moving forward.</p>
          <div className="rf-agent-welcome-meta">
            <CalendarClock size={15} />
            {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          </div>
        </div>
        <div className="rf-agent-welcome-art" aria-hidden="true">
          <div className="rf-agent-orbit orbit-one" />
          <div className="rf-agent-orbit orbit-two" />
          <div className="rf-agent-headset"><Users size={35} /></div>
          <span>✦</span>
        </div>
        <button className="rf-agent-refresh" onClick={() => loadTickets(true)} disabled={refreshing}>
          <RefreshCw size={16} className={refreshing ? "is-spinning" : ""} />
          {refreshing ? "Refreshing" : "Refresh"}
        </button>
      </section>

      {error && <div className="rf-agent-home-error"><AlertTriangle size={16} />{error}</div>}

      <section className="rf-agent-pulse-grid">
        <article className="rf-agent-pulse-card">
          <span className="rf-agent-pulse-icon purple"><Ticket size={18} /></span>
          <div><small>Active workload</small><strong>{active.length}</strong><span>Tickets to work on</span></div>
          <i>{tickets.length ? Math.round(resolved.length / tickets.length * 100) : 0}% resolved</i>
        </article>
        <article className="rf-agent-pulse-card">
          <span className="rf-agent-pulse-icon amber"><AlertTriangle size={18} /></span>
          <div><small>Priority attention</small><strong>{urgent.length}</strong><span>High / urgent tickets</span></div>
          <i className={urgent.length ? "needs-attention" : ""}>{urgent.length ? "Needs focus" : "All clear"}</i>
        </article>
        <article className="rf-agent-pulse-card">
          <span className="rf-agent-pulse-icon rose"><Clock3 size={18} /></span>
          <div><small>SLA at risk</small><strong>{overdue.length + dueSoon.length}</strong><span>Overdue or due in 24h</span></div>
          <i className={overdue.length ? "needs-attention" : ""}>{overdue.length} overdue</i>
        </article>
      </section>

      <section className="rf-agent-work-area">
        <div className="rf-agent-queue-panel">
          <div className="rf-agent-section-heading">
            <div><span className="rf-agent-kicker">NEXT UP</span><h2>Your action queue</h2><p>Prioritized by urgency and SLA deadline</p></div>
            <Link to="/agent/tickets" className="rf-agent-text-link">All tickets <ArrowUpRight size={15} /></Link>
          </div>

          <div className="rf-agent-queue-tabs">
            {[
              { id: "all", label: "All active", count: active.length },
              { id: "urgent", label: "Priority", count: urgent.length },
              { id: "overdue", label: "Overdue", count: overdue.length }
            ].map(tab => (
              <button key={tab.id} className={filter === tab.id ? "active" : ""} onClick={() => setFilter(tab.id)}>
                {tab.label}<span>{tab.count}</span>
              </button>
            ))}
          </div>

          {queue.length ? (
            <div className="rf-agent-queue-list">
              {queue.map(ticket => {
                const late = ticket.resolution_due_at && new Date(ticket.resolution_due_at).getTime() < Date.now();
                return (
                  <Link to={`/agent/tickets/${ticket.id}`} className="rf-agent-queue-item" key={ticket.id}>
                    <span className={`rf-agent-queue-priority priority-${ticket.priority || "medium"}`}><CircleDot size={15} /></span>
                    <span className="rf-agent-queue-info">
                      <strong>#{ticket.id} · {ticket.subject || "Untitled ticket"}</strong>
                      <small>{ticket.customer_name || "Customer"} <b>·</b> {labelize(ticket.status)}</small>
                    </span>
                    <span className={`rf-agent-queue-deadline ${late ? "overdue" : ""}`}><Clock3 size={13} />{dueTime(ticket.resolution_due_at)}</span>
                    <ArrowUpRight className="rf-agent-queue-arrow" size={16} />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rf-agent-queue-empty">
              <CheckCircle2 size={25} />
              <strong>{filter === "overdue" ? "No overdue tickets" : filter === "urgent" ? "No priority tickets" : "You’re all caught up"}</strong>
              <span>{filter === "all" ? "Newly assigned work will appear here." : "There’s nothing in this queue right now."}</span>
            </div>
          )}
          {active.length > 6 && <div className="rf-agent-queue-foot">Showing 6 of {active.length} active tickets <Link to="/agent/tickets">Open full queue <ArrowUpRight size={13} /></Link></div>}
        </div>

        <aside className="rf-agent-side-column">
          <div className="rf-agent-sla-card">
            <div className="rf-agent-sla-card-icon"><Clock3 size={19} /></div>
            <span className="rf-agent-kicker">DEADLINE CHECK</span>
            <h3>Stay ahead of the clock.</h3>
            <p>Keep an eye on tickets approaching their resolution deadline.</p>
            <div className="rf-agent-sla-numbers">
              <div><strong>{overdue.length}</strong><span>Overdue</span></div>
              <div><strong>{dueSoon.length}</strong><span>Due soon</span></div>
            </div>
            <Link to="/agent/tickets" className="rf-agent-sla-link">Review deadlines <ArrowUpRight size={14} /></Link>
          </div>

          <div className="rf-agent-shortcuts">
            <span className="rf-agent-kicker">WORKSPACE SHORTCUTS</span>
            <Link to="/agent/tickets"><span className="shortcut-icon"><Ticket size={17} /></span><span><strong>My tickets</strong><small>Search and manage assignments</small></span><ArrowUpRight size={15} /></Link>
            <Link to="/agent/customers"><span className="shortcut-icon"><Users size={17} /></span><span><strong>Customer feedback</strong><small>Review customer experiences</small></span><ArrowUpRight size={15} /></Link>
          </div>
        </aside>
      </section>

      <footer className="rf-agent-home-footer">
        <span><CheckCircle2 size={14} /> You’re viewing tickets assigned to your account</span>
        <span>{resolved.length} resolved · {tickets.length} total assigned</span>
      </footer>
    </div>
  );
}
