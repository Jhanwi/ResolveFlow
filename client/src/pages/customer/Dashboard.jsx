import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  Ticket, Clock3, CheckCircle2, RefreshCw, ArrowUpRight,
  Plus, CalendarDays, Sparkles, CircleDot, Layers3,
  AlertTriangle, ClipboardList
} from "lucide-react";
import { getMyTickets } from "../../services/ticketService";
import StatusBadge from "../../components/StatusBadge";
import PriorityBadge from "../../components/PriorityBadge";
import MyTickets from "./MyTickets";
import "./CustomerPages.css";

const isDone = ticket =>
  ["resolved", "closed"].includes(ticket.status);

const labelize = value =>
  String(value || "General Support")
    .replaceAll("_", " ")
    .replace(/\b\w/g, char => char.toUpperCase());

export default function Dashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showAllTickets, setShowAllTickets] = useState(searchParams.get("view") === "all");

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
    .slice(0, 7);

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

  const prioritySummary = ["critical", "high", "medium", "low"].map(priority => ({
    label: labelize(priority),
    value: tickets.filter(ticket => ticket.priority?.toLowerCase() === priority).length
  }));

  const priorityColors = ["#dc6464", "#e99a52", "#e6c45c", "#55a99a"];
  const priorityTotal = prioritySummary.reduce((sum, item) => sum + item.value, 0);
  let priorityOffset = 0;
  const priorityGradient = priorityTotal
    ? prioritySummary.map((item, index) => {
        const start = priorityOffset;
        priorityOffset += (item.value / priorityTotal) * 100;
        return `${priorityColors[index]} ${start}% ${priorityOffset}%`;
      }).join(", ")
    : "#e8edf1 0% 100%";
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

      <section className="rf-customer-status-overview">
        {[
          {
            label: "Open",
            count: tickets.filter(ticket => ticket.status?.toLowerCase() === "open").length,
            color: "#4b91c5"
          },
          {
            label: "In Progress",
            count: tickets.filter(ticket =>
              ["in_progress", "waiting_for_customer"].includes(ticket.status?.toLowerCase())
            ).length,
            color: "#d9a34d"
          },
          {
            label: "Resolved",
            count: tickets.filter(ticket =>
              ["resolved", "closed"].includes(ticket.status?.toLowerCase())
            ).length,
            color: "#45a580"
          }
        ].map(item => (
          <div className="rf-customer-status-overview-row" key={item.label}>
            <div className="rf-customer-status-overview-label">
              <span>{item.label}</span>
              <strong>{item.count}</strong>
            </div>
            <div className="rf-customer-status-overview-track">
              <span
                style={{
                  width: `${tickets.length ? (item.count / tickets.length) * 100 : 0}%`,
                  background: item.color
                }}
              />
            </div>
          </div>
        ))}
      </section>

      <section className="rf-customer-dashboard-main">
        <MyTickets
          embedded
          showAll={showAllTickets}
          onViewAll={() => {
            setShowAllTickets(value => {
              const next = !value;
              setSearchParams(next ? { view: "all" } : {});
              return next;
            });
          }}
          tickets={tickets}
          onTicketsChanged={() => loadTickets(true)}
        />

        <aside className="rf-customer-dashboard-side">
          <div className="rf-customer-panel rf-customer-status-panel">
            <div className="rf-customer-panel-heading">
              <div>
                <span className="rf-customer-dashboard-kicker">REQUEST URGENCY</span>
                <h2>Priority breakdown</h2>
                <p>See how your submitted requests are prioritized.</p>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "28px", flexWrap: "wrap", padding: "12px 0" }}>
              <div
                role="img"
                aria-label={`Priority breakdown: ${prioritySummary.map(item => `${item.label}: ${item.value}`).join(", ")}`}
                style={{
                  width: "156px",
                  height: "156px",
                  borderRadius: "50%",
                  background: `conic-gradient(${priorityGradient})`,
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0
                }}
              >
                <div style={{ width: "104px", height: "104px", borderRadius: "50%", background: "var(--rf-customer-panel-bg, #fff)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                  <strong style={{ fontSize: "27px", lineHeight: 1.2 }}>{priorityTotal}</strong>
                  <span style={{ fontSize: "11px", color: "var(--rf-text-muted, #78838d)" }}>Total requests</span>
                </div>
              </div>
              <div style={{ display: "grid", gap: "13px", minWidth: "120px" }}>
                {prioritySummary.map((item, index) => (
                  <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "9px", justifyContent: "space-between" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: priorityColors[index], flexShrink: 0 }} />
                      <span>{item.label}</span>
                    </span>
                    <strong>{item.value}</strong>
                  </div>
                ))}
              </div>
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


    </div>
  );
}
