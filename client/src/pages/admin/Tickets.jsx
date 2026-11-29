import { useEffect, useMemo, useState } from "react";
import {
  Ticket, Clock3, UserX, AlertTriangle,
  CalendarDays, TrendingUp
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip
} from "recharts";

import {
  getAllTickets,
  getDashboard,
  getAgents,
  assignTicket
} from "../../services/adminService";

import StatusBadge from "../../components/StatusBadge";
import PriorityBadge from "../../components/PriorityBadge";

const Tickets = () => {
  const [tickets, setTickets] =
    useState([]);

  const [allTickets, setAllTickets] =
    useState([]);

  const [statusPeriod, setStatusPeriod] =
    useState("7");

  const [stats, setStats] = useState({});

  const [agents, setAgents] =
    useState([]);

  const [search, setSearch] =
    useState("");

  const [status, setStatus] =
    useState("");

  const [priority, setPriority] =
    useState("");

  const [agentId, setAgentId] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [assigning, setAssigning] =
    useState(null);

  const [error, setError] =
    useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const totalPages = Math.max(1, Math.ceil(tickets.length / pageSize));

  const paginatedTickets = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return tickets.slice(start, start + pageSize);
  }, [tickets, currentPage, pageSize]);

  const startItem = tickets.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, tickets.length);

  const statusAnalytics = useMemo(() => {
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - Number(statusPeriod) + 1);

    const counts = {};

    allTickets.forEach(ticket => {
      const created = new Date(ticket.created_at);
      if (Number.isNaN(created.getTime()) || created < cutoff) return;

      const key = ticket.status || "open";
      counts[key] = (counts[key] || 0) + 1;
    });

    const colors = {
      open: "#d18b62",
      assigned: "#91a994",
      in_progress: "#789783",
      waiting_for_customer: "#c6a66b",
      resolved: "#527b63",
      closed: "#aeb9ae"
    };

    return Object.entries(counts)
      .map(([status, count]) => ({
        status,
        label: status.replaceAll("_", " ").replace(/\\b\\w/g, c => c.toUpperCase()),
        count,
        color: colors[status] || "#91a994"
      }))
      .sort((a, b) => b.count - a.count);
  }, [allTickets, statusPeriod]);

  const weeklyVolume = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - 6 + index);

      return {
        key: date.toLocaleDateString("en-CA"),
        day: date.toLocaleDateString("en-IN", { weekday: "short" }),
        tickets: 0
      };
    });

    const dayCounts = Object.fromEntries(
      days.map(day => [day.key, 0])
    );

    allTickets.forEach(ticket => {
      const created = new Date(ticket.created_at);
      if (Number.isNaN(created.getTime())) return;

      const key = created.toLocaleDateString("en-CA");
      if (key in dayCounts) dayCounts[key] += 1;
    });

    return days.map(day => ({
      ...day,
      tickets: dayCounts[day.key]
    }));
  }, [allTickets]);

  const attentionTickets = useMemo(() => {
    const now = Date.now();
    const activeTickets = allTickets
      .filter(ticket => !["resolved", "closed"].includes(ticket.status))
      .map(ticket => {
        const deadlines = [
          ticket.response_due_at,
          ticket.resolution_due_at
        ]
          .filter(Boolean)
          .map(value => new Date(value).getTime())
          .filter(value => !Number.isNaN(value));

        const overdue = deadlines.some(value => value < now);
        const approaching = !overdue &&
          deadlines.some(value => value <= now + 24 * 60 * 60 * 1000);
        const unassigned = !ticket.agent_id;
        const highPriority = ["high", "urgent", "critical"].includes(
          String(ticket.priority || "").toLowerCase()
        );

        return {
          ...ticket,
          overdue,
          approaching,
          unassigned,
          highPriority,
          needsAttention: overdue || approaching || unassigned || highPriority
        };
      })
      .filter(ticket => ticket.needsAttention)
      .sort((a, b) =>
        Number(b.overdue) - Number(a.overdue) ||
        Number(b.unassigned) - Number(a.unassigned) ||
        Number(b.highPriority) - Number(a.highPriority) ||
        Number(b.approaching) - Number(a.approaching)
      );

    return activeTickets;
  }, [allTickets]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [
        ticketData,
        agentData,
        dashboardData
      ] = await Promise.all([
        getAllTickets(),
        getAgents(),
        getDashboard()
      ]);

      setTickets(
        ticketData.tickets
      );

      setAllTickets(
        ticketData.tickets
      );

      setAgents(
        agentData.agents
      );

      setStats(dashboardData.stats || {});
    } catch (error) {
      console.error(error);

      setError(
        error.response?.data?.message ||
          "Unable to load tickets"
      );
    } finally {
      setLoading(false);
    }
  };

  const loadTickets = async () => {
    try {
      setLoading(true);
      setError("");

      const data =
        await getAllTickets({
          search,
          status,
          priority,
          agentId
        });

      setTickets(data.tickets);
      setCurrentPage(1);
    } catch (error) {
      console.error(error);

      setError(
        error.response?.data?.message ||
          "Unable to load tickets"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (
    ticketId,
    selectedAgentId
  ) => {
    if (!selectedAgentId) {
      return;
    }

    try {
      setAssigning(ticketId);
      setError("");

      await assignTicket(
        ticketId,
        Number(selectedAgentId)
      );

      await loadTickets();
    } catch (error) {
      console.error(error);

      setError(
        error.response?.data?.message ||
          "Unable to assign ticket"
      );
    } finally {
      setAssigning(null);
    }
  };

  const handleSearch = (event) => {
    event.preventDefault();

    loadTickets();
  };

  return (
    <div className="page">
      <header className="rf-queue-header">
        <div>
          <span className="rf-queue-eyebrow">SUPPORT OPERATIONS</span>
          <h1>Ticket queue, <em>in focus.</em> 🎯</h1>
          <p>Track incoming requests, monitor priorities, and keep your team moving.</p>
        </div>
        <div className="rf-queue-header-art" aria-hidden="true">
          <img src="/images/support-team.svg" alt="" />
          <span>✳</span>
        </div>
        <div className="rf-queue-header-icon">
          <CalendarDays size={16} />
          {new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short"
          })}
        </div>
      </header>

      <section className="rf-queue-metrics">
        <article className="rf-queue-metric rf-queue-open">
          <div><span>Open tickets</span><Ticket size={19} /></div>
          <strong>{stats.openTickets ?? 0}</strong>
          <small>Awaiting support</small>
        </article>

        <article className="rf-queue-metric rf-queue-pending">
          <div><span>Pending tickets</span><Clock3 size={19} /></div>
          <strong>{stats.pendingTickets ?? 0}</strong>
          <small>In progress or waiting</small>
        </article>

        <article className="rf-queue-metric rf-queue-unassigned">
          <div><span>Unassigned</span><UserX size={19} /></div>
          <strong>{stats.unassignedTickets ?? 0}</strong>
          <small>Need an agent</small>
        </article>

        <article className="rf-queue-metric rf-queue-priority">
          <div><span>High priority</span><AlertTriangle size={19} /></div>
          <strong>{stats.highPriorityTickets ?? 0}</strong>
          <small>Active urgent requests</small>
        </article>
      </section>

      <section className="rf-queue-analytics">
        <article className="rf-queue-analytics-card rf-queue-status-panel">
          <div className="rf-queue-panel-heading">
            <div>
              <span>QUEUE OVERVIEW</span>
              <h2>Ticket status</h2>
            </div>
            <select
              aria-label="Ticket status date range"
              value={statusPeriod}
              onChange={event => setStatusPeriod(event.target.value)}
            >
              <option value="7">7 days</option>
              <option value="14">14 days</option>
              <option value="30">30 days</option>
            </select>
          </div>

          {statusAnalytics.length === 0 ? (
            <div className="rf-queue-chart-empty">No tickets created in this period.</div>
          ) : (
            <div className="rf-queue-status-chart">
              {statusAnalytics.map(item => (
                <div className="rf-queue-status-row" key={item.status}>
                  <span>{item.label}</span>
                  <div className="rf-queue-status-track">
                    <span
                      style={{
                        width: `${Math.max(3, item.count / Math.max(...statusAnalytics.map(row => row.count)) * 100)}%`,
                        background: item.color
                      }}
                    />
                  </div>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          )}
          <small className="rf-queue-panel-footnote">
            Tickets created in the selected period
          </small>
        </article>

        <article className="rf-queue-analytics-card rf-queue-volume-panel">
          <div className="rf-queue-panel-heading">
            <div>
              <span>LAST 7 DAYS</span>
              <h2><TrendingUp size={17} /> Ticket volume</h2>
            </div>
            <strong className="rf-queue-volume-total">
              {weeklyVolume.reduce((sum, day) => sum + day.tickets, 0)}
              <small> tickets</small>
            </strong>
          </div>

          <div className="rf-queue-volume-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyVolume} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9eee9" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#829084", fontSize: 11 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#829084", fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="tickets" name="Tickets created" fill="#789783" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="rf-queue-analytics-card rf-queue-attention-panel">
          <div className="rf-queue-panel-heading">
            <div>
              <span>PRIORITY MONITOR</span>
              <h2><AlertTriangle size={17} /> Needs attention</h2>
            </div>
            <strong className="rf-queue-attention-total">{attentionTickets.length}</strong>
          </div>

          {attentionTickets.length === 0 ? (
            <div className="rf-queue-chart-empty">All active tickets are on track.</div>
          ) : (
            <div className="rf-queue-attention-list">
              {attentionTickets.slice(0, 4).map(ticket => (
                <div className="rf-queue-attention-item" key={ticket.id}>
                  <div>
                    <strong>#{ticket.id} · {ticket.subject}</strong>
                    <small>
                      {[
                        ticket.overdue && "SLA overdue",
                        ticket.unassigned && "Unassigned",
                        ticket.highPriority && "High priority",
                        ticket.approaching && "Due within 24h"
                      ].filter(Boolean).join(" · ")}
                    </small>
                  </div>
                  <span>{ticket.priority}</span>
                </div>
              ))}
              {attentionTickets.length > 4 && (
                <small className="rf-queue-panel-footnote">
                  +{attentionTickets.length - 4} more tickets need attention
                </small>
              )}
            </div>
          )}
        </article>
      </section>

      <div className="filter-card">
        <form
          className="filters"
          onSubmit={handleSearch}
        >
          <div className="form-group">
            <label htmlFor="search">
              Search
            </label>

            <input
              id="search"
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
              placeholder="Search tickets..."
            />
          </div>

          <div className="form-group">
            <label htmlFor="status">
              Status
            </label>

            <select
              id="status"
              value={status}
              onChange={(event) =>
                setStatus(
                  event.target.value
                )
              }
            >
              <option value="">
                All statuses
              </option>

              <option value="open">
                Open
              </option>

              <option value="assigned">
                Assigned
              </option>

              <option value="in_progress">
                In Progress
              </option>

              <option value="waiting_for_customer">
                Waiting for Customer
              </option>

              <option value="resolved">
                Resolved
              </option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="priority">
              Priority
            </label>

            <select
              id="priority"
              value={priority}
              onChange={(event) =>
                setPriority(
                  event.target.value
                )
              }
            >
              <option value="">
                All priorities
              </option>

              <option value="low">
                Low
              </option>

              <option value="medium">
                Medium
              </option>

              <option value="high">
                High
              </option>

              <option value="critical">
                Critical
              </option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="agent">
              Agent
            </label>

            <select
              id="agent"
              value={agentId}
              onChange={(event) =>
                setAgentId(
                  event.target.value
                )
              }
            >
              <option value="">
                All agents
              </option>

              {agents.map((agent) => (
                <option
                  key={agent.id}
                  value={agent.id}
                >
                  {agent.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="primary-button"
          >
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="form-message error">
          {error}
        </div>
      )}

      <div className="table-card">
        {loading ? (
          <p>Loading tickets...</p>
        ) : tickets.length === 0 ? (
          <div className="empty-state">
            <p>
              No tickets found.
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Subject</th>
                  <th>Customer</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned Agent</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {paginatedTickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td>
                      #{ticket.id}
                    </td>

                    <td>
                      <strong>
                        {ticket.subject}
                      </strong>

                      <small>
                        {ticket.category ||
                          "General"}
                      </small>

                      <small>
                        Area: {ticket.functional_area || "Not selected"}
                      </small>
                    </td>

                    <td>
                      <strong>
                        {ticket.customer_name}
                      </strong>

                      <small>
                        {ticket.customer_email}
                      </small>
                    </td>

                    <td>
                      <PriorityBadge
                        priority={
                          ticket.priority
                        }
                      />
                    </td>

                    <td>
                      <StatusBadge
                        status={
                          ticket.status
                        }
                      />
                    </td>

                    <td>
                      <select
                        value={
                          ticket.agent_id ||
                          ""
                        }
                        onChange={(event) =>
                          handleAssign(
                            ticket.id,
                            event.target.value
                          )
                        }
                        disabled={
                          assigning ===
                          ticket.id
                        }
                      >
                        <option value="">
                          Unassigned
                        </option>

                        {agents
                          .filter(
                            (agent) =>
                              String(agent.id) ===
                                String(ticket.agent_id) ||
                              (
                                agent.functional_area ===
                                  ticket.functional_area &&
                                agent.availability === "available"
                              )
                          )
                          .map((agent) => (
                            <option
                              key={agent.id}
                              value={agent.id}
                            >
                              {agent.name}
                              {agent.availability !== "available"
                                ? " (currently assigned)"
                                : ""}
                            </option>
                          ))}

                        {!agents.some(
                          (agent) =>
                            agent.functional_area ===
                              ticket.functional_area &&
                            agent.availability === "available"
                        ) && !ticket.agent_id && (
                          <option value="" disabled>
                            No available matching agents
                          </option>
                        )}
                      </select>
                    </td>

                    <td>
                      {assigning ===
                      ticket.id
                        ? "Saving..."
                        : ticket.agent_id
                        ? "Assigned"
                        : "Assign"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && tickets.length > 0 && (
          <div className="rf-pagination">
            <div className="rf-pagination-info">
              Showing <strong>{startItem}–{endItem}</strong> of{" "}
              <strong>{tickets.length}</strong> tickets
            </div>

            <div className="rf-pagination-controls">
              <label htmlFor="ticket-page-size">Rows per page</label>
              <select
                id="ticket-page-size"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setCurrentPage(1);
                }}
              >
                {[5, 10, 20, 50].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>

              <span className="rf-pagination-page">
                Page {currentPage} of {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={currentPage === 1}
              >
                ← Previous
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                disabled={currentPage >= totalPages}
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Tickets;