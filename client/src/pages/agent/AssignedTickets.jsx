import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ticket,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
  RotateCcw,
  ExternalLink
} from "lucide-react";

import {
  getAgentTickets,
  updateTicketStatus
} from "../../services/agentService";

import StatusBadge from "../../components/StatusBadge";
import PriorityBadge from "../../components/PriorityBadge";
import "./../admin/Tickets.css";
import "./AssignedTickets.css";

const getDeadlineInfo = (deadline, resolved = false) => {
  if (resolved) {
    return { label: "Completed", className: "rf-agent-sla-complete" };
  }

  if (!deadline) {
    return { label: "No deadline", className: "rf-agent-sla-neutral" };
  }

  const remaining = new Date(deadline).getTime() - Date.now();

  if (Number.isNaN(remaining)) {
    return { label: "Unavailable", className: "rf-agent-sla-neutral" };
  }

  if (remaining < 0) {
    return {
      label: "Overdue",
      className: "rf-agent-sla-overdue"
    };
  }

  if (remaining <= 24 * 60 * 60 * 1000) {
    const hours = Math.max(1, Math.ceil(remaining / (60 * 60 * 1000)));

    return {
      label: `Due in ${hours}h`,
      className: "rf-agent-sla-warning"
    };
  }

  return {
    label: new Date(deadline).toLocaleDateString(),
    className: "rf-agent-sla-neutral"
  };
};

const AssignedTickets = () => {
  const [tickets, setTickets] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [quickView, setQuickView] = useState("all");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [resolving, setResolving] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadTickets = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      setError("");
      const data = await getAgentTickets();
      setTickets(data.tickets || []);
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Unable to load assigned tickets."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tickets.filter((ticket) => {
      const matchesSearch =
        !query ||
        String(ticket.id).includes(query) ||
        (ticket.subject || "").toLowerCase().includes(query) ||
        (ticket.customer_name || "").toLowerCase().includes(query) ||
        (ticket.customer_email || "").toLowerCase().includes(query);

      const matchesStatus = !status || ticket.status === status;
      const matchesPriority = !priority || ticket.priority === priority;

      const isResolved = ["resolved", "closed"].includes(
        String(ticket.status || "").toLowerCase()
      );
      const deadline = ticket.resolution_due_at
        ? new Date(ticket.resolution_due_at).getTime()
        : null;
      const now = Date.now();
      const matchesQuickView = {
        all: true,
        active: !isResolved,
        overdue: !isResolved && deadline !== null && !Number.isNaN(deadline) && deadline < now,
        due_soon: !isResolved && deadline !== null && !Number.isNaN(deadline) &&
          deadline >= now && deadline <= now + 24 * 60 * 60 * 1000,
        high_priority: !isResolved && ["high", "critical"].includes(
          String(ticket.priority || "").toLowerCase()
        ),
        waiting: String(ticket.status || "").toLowerCase() === "waiting_for_customer",
        resolved: isResolved
      }[quickView];

      return matchesSearch && matchesStatus && matchesPriority && matchesQuickView;
    });
  }, [tickets, search, status, priority, quickView]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / pageSize));

  const paginatedTickets = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTickets.slice(start, start + pageSize);
  }, [filteredTickets, currentPage, pageSize]);

  const openCount = tickets.filter(
    (ticket) => ["open", "assigned", "in_progress"].includes(ticket.status)
  ).length;

  const pendingCount = tickets.filter(
    (ticket) => ticket.status === "waiting_for_customer"
  ).length;

  const resolvedCount = tickets.filter(
    (ticket) => ticket.status === "resolved"
  ).length;

  const criticalCount = tickets.filter(
    (ticket) => ["critical", "high"].includes(ticket.priority) &&
      ticket.status !== "resolved"
  ).length;

  const overdueCount = tickets.filter((ticket) => {
    if (ticket.status === "resolved" || !ticket.resolution_due_at) return false;
    return new Date(ticket.resolution_due_at).getTime() < Date.now();
  }).length;

  const quickViewCounts = useMemo(() => {
    const now = Date.now();
    const unresolved = tickets.filter(
      (ticket) => !["resolved", "closed"].includes(
        String(ticket.status || "").toLowerCase()
      )
    );

    return {
      all: tickets.length,
      active: unresolved.length,
      overdue: unresolved.filter((ticket) => {
        const deadline = new Date(ticket.resolution_due_at).getTime();
        return ticket.resolution_due_at && !Number.isNaN(deadline) && deadline < now;
      }).length,
      due_soon: unresolved.filter((ticket) => {
        const deadline = new Date(ticket.resolution_due_at).getTime();
        return ticket.resolution_due_at && !Number.isNaN(deadline) &&
          deadline >= now && deadline <= now + 24 * 60 * 60 * 1000;
      }).length,
      high_priority: unresolved.filter(
        (ticket) => ["high", "critical"].includes(
          String(ticket.priority || "").toLowerCase()
        )
      ).length,
      waiting: tickets.filter(
        (ticket) => ticket.status === "waiting_for_customer"
      ).length,
      resolved: tickets.filter(
        (ticket) => ["resolved", "closed"].includes(
          String(ticket.status || "").toLowerCase()
        )
      ).length
    };
  }, [tickets]);

  const handleResolve = async (ticket) => {
    const confirmed = window.confirm(
      `Mark ticket #${ticket.id} as resolved?\n\nThe customer will receive a resolution notification.`
    );

    if (!confirmed) return;

    try {
      setResolving(ticket.id);
      setError("");
      setSuccess("");

      await updateTicketStatus(ticket.id, "resolved");

      setTickets((previous) =>
        previous.map((item) =>
          item.id === ticket.id
            ? { ...item, status: "resolved" }
            : item
        )
      );

      setSuccess(`Ticket #${ticket.id} has been resolved successfully.`);
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Unable to resolve ticket."
      );
    } finally {
      setResolving(null);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    setPriority("");
    setQuickView("all");
    setCurrentPage(1);
  };

  const handleFilterChange = (setter, value) => {
    setter(value);
    setCurrentPage(1);
  };

  const startItem = filteredTickets.length
    ? (currentPage - 1) * pageSize + 1
    : 0;

  const endItem = Math.min(currentPage * pageSize, filteredTickets.length);

  return (
    <div className="page rf-ticket-page rf-agent-ticket-page">
      <section className="rf-ticket-stats">
        <article className="rf-ticket-stat">
          <div className="rf-ticket-stat-icon rf-stat-open">
            <Ticket size={18} />
          </div>
          <div>
            <span>Active tickets</span>
            <strong>{openCount}</strong>
          </div>
        </article>

        <article className="rf-ticket-stat">
          <div className="rf-ticket-stat-icon rf-stat-pending">
            <Clock3 size={18} />
          </div>
          <div>
            <span>Waiting for customer</span>
            <strong>{pendingCount}</strong>
          </div>
        </article>

        <article className="rf-ticket-stat">
          <div className="rf-ticket-stat-icon rf-stat-unassigned">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <span>Resolved tickets</span>
            <strong>{resolvedCount}</strong>
          </div>
        </article>

        <article className="rf-ticket-stat">
          <div className="rf-ticket-stat-icon rf-stat-priority">
            <AlertTriangle size={18} />
          </div>
          <div>
            <span>High / critical priority</span>
            <strong>{criticalCount}</strong>
          </div>
        </article>
      </section>

      <section className="rf-ticket-workspace">
        <div className="rf-agent-ticket-overview">
          <div className="rf-agent-overdue-indicator">
            <AlertTriangle size={16} />
            <span>{overdueCount} overdue</span>
          </div>
        </div>

        <div className="rf-agent-ticket-quick-views" role="group" aria-label="Ticket quick views">
          {[
            ["all", "All tickets"],
            ["active", "Active"],
            ["overdue", "Overdue"],
            ["due_soon", "Due soon"],
            ["high_priority", "High / critical"],
            ["waiting", "Waiting"],
            ["resolved", "Resolved"]
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={quickView === key ? "active" : ""}
              onClick={() => {
                setQuickView(key);
                setCurrentPage(1);
              }}
              aria-pressed={quickView === key}
            >
              <span>{label}</span>
              <strong>{quickViewCounts[key]}</strong>
            </button>
          ))}
        </div>

        <form
          className="rf-ticket-filters"
          onSubmit={(event) => event.preventDefault()}
        >
          <div className="rf-ticket-search">
            <Search size={17} />
            <input
              type="search"
              aria-label="Search assigned tickets"
              placeholder="Search ticket, subject or customer..."
              value={search}
              onChange={(event) =>
                handleFilterChange(setSearch, event.target.value)
              }
            />
          </div>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(event) =>
              handleFilterChange(setStatus, event.target.value)
            }
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In progress</option>
            <option value="waiting_for_customer">Waiting for customer</option>
            <option value="resolved">Resolved</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={priority}
            onChange={(event) =>
              handleFilterChange(setPriority, event.target.value)
            }
          >
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>

          <button
            type="button"
            className="rf-ticket-clear"
            onClick={clearFilters}
            title="Clear filters"
            aria-label="Clear filters"
          >
            <RotateCcw size={16} />
          </button>
        </form>

        {error && (
          <div className="form-message error rf-ticket-error">
            {error}
          </div>
        )}

        {success && (
          <div className="form-message success rf-ticket-error">
            {success}
          </div>
        )}

        <div className="rf-ticket-list-heading">
          <div>
            <span>
              {loading
                ? "Updating ticket list..."
                : `${filteredTickets.length} of ${tickets.length} tickets`}
            </span>
          </div>

          <button
            type="button"
            className="rf-ticket-refresh"
            onClick={() => loadTickets(true)}
            disabled={loading || refreshing}
          >
            <RefreshCw
              size={15}
              className={refreshing ? "rf-refresh-spinning" : ""}
            />
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
        </div>

        {loading ? (
          <div className="rf-ticket-state">Loading assigned tickets...</div>
        ) : filteredTickets.length === 0 ? (
          <div className="rf-ticket-state">
            <Ticket size={30} />
            <strong>
              {tickets.length === 0 ? "No tickets assigned" : "No tickets found"}
            </strong>
            <span>
              {tickets.length === 0
                ? "Tickets assigned to you will appear here."
                : "Try changing your filters or clearing the search."}
            </span>
            {(search || status || priority) && (
              <button type="button" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="rf-ticket-table-wrap">
            <table className="rf-ticket-table rf-agent-ticket-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Customer</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Resolution SLA</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {paginatedTickets.map((ticket) => {
                  const resolved = ticket.status === "resolved";
                  const sla = getDeadlineInfo(
                    ticket.resolution_due_at,
                    resolved
                  );

                  return (
                    <tr key={ticket.id}>
                      <td className="rf-ticket-main-cell">
                        <strong>#{ticket.id} · {ticket.subject}</strong>
                        <span>{ticket.category || "General"}</span>
                      </td>

                      <td className="rf-ticket-customer-cell">
                        <strong>{ticket.customer_name || "Unknown customer"}</strong>
                        <span>{ticket.customer_email || "—"}</span>
                      </td>

                      <td>
                        <PriorityBadge priority={ticket.priority} />
                      </td>

                      <td>
                        <StatusBadge status={ticket.status} />
                      </td>

                      <td>
                        <span className={`rf-agent-sla ${sla.className}`}>
                          {sla.label}
                        </span>
                      </td>

                      <td>
                        <div className="rf-agent-ticket-actions">
                          <Link
                            to={`/agent/tickets/${ticket.id}`}
                            className="rf-agent-open-ticket"
                            title="Open ticket"
                          >
                            <ExternalLink size={15} />
                            Open
                          </Link>

                          {!resolved && (
                            <button
                              type="button"
                              className="rf-agent-resolve-ticket"
                              onClick={() => handleResolve(ticket)}
                              disabled={resolving === ticket.id}
                            >
                              <CheckCircle2 size={15} />
                              {resolving === ticket.id ? "Resolving..." : "Resolve"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredTickets.length > 0 && (
          <div className="rf-ticket-pagination">
            <span>
              Showing <strong>{startItem}–{endItem}</strong> of{" "}
              <strong>{filteredTickets.length}</strong>
            </span>

            <div className="rf-ticket-pagination-actions">
              <label htmlFor="agent-ticket-page-size">Rows</label>
              <select
                id="agent-ticket-page-size"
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

              <span>Page {currentPage} of {totalPages}</span>

              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                disabled={currentPage >= totalPages}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default AssignedTickets;
