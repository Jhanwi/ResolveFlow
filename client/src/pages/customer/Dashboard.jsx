import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  Ticket, Clock3, CheckCircle2, RefreshCw, ArrowUpRight,
  Plus, CalendarDays, Sparkles, CircleDot, Layers3,
  AlertTriangle, ClipboardList
} from "lucide-react";
import { getMyTickets } from "../../services/ticketService";
import StatusBadge from "../../components/StatusBadge";
import PriorityBadge from "../../components/PriorityBadge";
import "./CustomerPages.css";

const isDone = ticket =>
  ["resolved", "closed"].includes(ticket.status);

const labelize = value =>
  String(value || "General Support")
    .replaceAll("_", " ")
    .replace(/\b\w/g, char => char.toUpperCase());

export default function Dashboard() {
  const { user } = useAuth();

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadTickets = async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else setLoading(true);

      setError("");
      const result = await getMyTickets();
      setTickets(result.tickets || []);
    } catch (err) {
      console.error("Customer dashboard error:", err);
      setError(
        err.response?.data?.message || "Unable to load your support overview."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const active = tickets.filter(ticket => !isDone(ticket));
  const resolved = tickets.filter(isDone);
  const waiting = tickets.filter(ticket =>
    ["open", "pending", "reopened"].includes(ticket.status)
  );

  const resolutionRate = tickets.length
    ? Math.round((resolved.length / tickets.length) * 100)
    : 0;

  const recentTickets = [...tickets]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 5);

  const areaSummary = useMemo(() => {
    const areas = {};

    tickets.forEach(ticket => {
      const area = labelize(ticket.functional_area || ticket.category);
      areas[area] = (areas[area] || 0) + 1;
    });

    return Object.entries(areas)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [tickets]);

  const statusSummary = [
    { label: "Open", value: tickets.filter(t => t.status === "open").length },
    { label: "In progress", value: tickets.filter(t => t.status === "in_progress").length },
    { label: "Pending", value: tickets.filter(t => t.status === "pending").length },
    { label: "Resolved", value: resolved.length }
  ];

  const maxAreaCount = Math.max(1, ...areaSummary.map(([, count]) => count));

  if (loading) {
    return (
      <div className="rf-customer-dashboard-loading">
        <Sparkles size={22} />
        Preparing your support overview...
      </div>
    );
  }

  return (
    <div className="rf-customer-dashboard">
      <section className="rf-customer-welcome">
        <div className="rf-customer-welcome-content">
          <span className="rf-customer-dashboard-kicker">
            <Sparkles size={13} /> YOUR SUPPORT SPACE
          </span>

          <h1>Welcome back, {user?.name?.split(" ")[0] || "there"}.</h1>

          <p>
            Keep track of your requests, follow progress, and get help
            whenever you need it.
          </p>

          <div className="rf-customer-welcome-date">
            <CalendarDays size={15} />
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric"
            })}
          </div>

          <Link to="/tickets/create" className="rf-customer-create-button">
            <Plus size={17} /> Create a ticket
          </Link>
        </div>

        <div className="rf-customer-welcome-art" aria-hidden="true">
          <div className="rf-customer-orbit orbit-one" />
          <div className="rf-customer-orbit orbit-two" />
          <div className="rf-customer-welcome-icon">
            <ClipboardList size={37} />
          </div>
          <span className="rf-customer-art-spark">✦</span>
        </div>

        <button
          className="rf-customer-refresh"
          onClick={() => loadTickets(true)}
          disabled={refreshing}
          aria-label="Refresh dashboard"
        >
          <RefreshCw
            size={16}
            className={refreshing ? "is-spinning" : ""}
          />
          {refreshing ? "Refreshing" : "Refresh"}
        </button>
      </section>

      {error && (
        <div className="rf-customer-error">
          <AlertTriangle size={16} />
          {error}
          <button onClick={() => loadTickets(true)}>Try again</button>
        </div>
      )}

      <section className="rf-customer-dashboard-stats">
        <article className="rf-customer-dashboard-stat">
          <span className="rf-customer-stat-icon teal">
            <Ticket size={19} />
          </span>
          <div>
            <small>Total requests</small>
            <strong>{tickets.length}</strong>
            <span>All tickets you've submitted</span>
          </div>
        </article>

        <article className="rf-customer-dashboard-stat">
          <span className="rf-customer-stat-icon blue">
            <Clock3 size={19} />
          </span>
          <div>
            <small>Active requests</small>
            <strong>{active.length}</strong>
            <span>Still being handled</span>
          </div>
        </article>

        <article className="rf-customer-dashboard-stat">
          <span className="rf-customer-stat-icon green">
            <CheckCircle2 size={19} />
          </span>
          <div>
            <small>Resolved requests</small>
            <strong>{resolved.length}</strong>
            <span>Successfully completed</span>
          </div>
        </article>

        <article className="rf-customer-dashboard-stat">
          <span className="rf-customer-stat-icon amber">
            <Layers3 size={19} />
          </span>
          <div>
            <small>Resolution rate</small>
            <strong>{resolutionRate}%</strong>
            <span>Of your submitted requests</span>
          </div>
        </article>
      </section>

      <section className="rf-customer-dashboard-main">
        <div className="rf-customer-panel rf-customer-recent-panel">
          <div className="rf-customer-panel-heading">
            <div>
              <span className="rf-customer-dashboard-kicker">YOUR ACTIVITY</span>
              <h2>Recent support requests</h2>
              <p>Follow the latest updates on your tickets.</p>
            </div>

            <Link to="/tickets" className="rf-customer-dashboard-link">
              View all <ArrowUpRight size={15} />
            </Link>
          </div>

          {recentTickets.length ? (
            <div className="rf-customer-ticket-list">
              {recentTickets.map(ticket => (
                <Link
                  to={`/tickets/${ticket.id}`}
                  className="rf-customer-ticket-item"
                  key={ticket.id}
                >
                  <span className="rf-customer-ticket-icon">
                    <Ticket size={17} />
                  </span>

                  <span className="rf-customer-ticket-info">
                    <strong>
                      #{ticket.id} · {ticket.subject || "Untitled request"}
                    </strong>
                    <small>
                      {labelize(ticket.functional_area || ticket.category)}
                      <span>·</span>
                      {ticket.created_at
                        ? new Date(ticket.created_at).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short"
                          })
                        : "Date unavailable"}
                    </small>
                  </span>

                  <span className="rf-customer-ticket-badges">
                    <PriorityBadge priority={ticket.priority} />
                    <StatusBadge status={ticket.status} />
                  </span>

                  <ArrowUpRight
                    size={16}
                    className="rf-customer-ticket-arrow"
                  />
                </Link>
              ))}
            </div>
          ) : (
            <div className="rf-customer-dashboard-empty">
              <span><Ticket size={25} /></span>
              <h3>No support requests yet</h3>
              <p>When you submit a ticket, its progress will appear here.</p>
              <Link to="/tickets/create" className="rf-customer-dashboard-link">
                Create your first ticket <ArrowUpRight size={15} />
              </Link>
            </div>
          )}

          {tickets.length > 5 && (
            <div className="rf-customer-ticket-list-footer">
              Showing 5 of {tickets.length} requests
              <Link to="/tickets">Open all tickets</Link>
            </div>
          )}
        </div>

        <aside className="rf-customer-dashboard-side">
          <div className="rf-customer-panel rf-customer-status-panel">
            <div className="rf-customer-panel-heading">
              <div>
                <span className="rf-customer-dashboard-kicker">TICKET HEALTH</span>
                <h2>Request status</h2>
                <p>Where your requests currently stand.</p>
              </div>
            </div>

            <div className="rf-customer-resolution">
              <div
                className="rf-customer-resolution-ring"
                style={{ "--resolution": `${resolutionRate}%` }}
              >
                <div>
                  <strong>{resolutionRate}%</strong>
                  <small>Resolved</small>
                </div>
              </div>
              <div className="rf-customer-resolution-caption">
                <strong>{resolved.length} of {tickets.length}</strong>
                <span>requests completed</span>
              </div>
            </div>

            <div className="rf-customer-status-list">
              {statusSummary.map(item => (
                <div className="rf-customer-status-row" key={item.label}>
                  <span><CircleDot size={13} /> {item.label}</span>
                  <strong>{item.value}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="rf-customer-panel rf-customer-area-panel">
            <div className="rf-customer-panel-heading">
              <div>
                <span className="rf-customer-dashboard-kicker">YOUR REQUESTS</span>
                <h2>Support categories</h2>
                <p>Areas where you've requested help.</p>
              </div>
            </div>

            {areaSummary.length ? (
              <div className="rf-customer-area-list">
                {areaSummary.map(([area, count]) => (
                  <div className="rf-customer-area-row" key={area}>
                    <div>
                      <span>{area}</span>
                      <strong>{count}</strong>
                    </div>
                    <div className="rf-customer-area-track">
                      <span style={{ width: `${(count / maxAreaCount) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rf-customer-area-empty">
                Your category summary will appear after you submit a ticket.
              </div>
            )}
          </div>
        </aside>
      </section>

      <section className="rf-customer-dashboard-bottom">
        <div>
          <span className="rf-customer-bottom-icon"><Clock3 size={18} /></span>
          <div>
            <strong>{waiting.length} request{waiting.length !== 1 ? "s" : ""} awaiting progress</strong>
            <p>Check your ticket details for the latest updates from the support team.</p>
          </div>
        </div>
        <Link to="/tickets">
          Track my requests <ArrowUpRight size={15} />
        </Link>
      </section>

      <footer className="rf-customer-dashboard-footer">
        <span><CheckCircle2 size={14} /> Your personal support overview</span>
        <span>{tickets.length} total requests · {active.length} active</span>
      </footer>
    </div>
  );
}
