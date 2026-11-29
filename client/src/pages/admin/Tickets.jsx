import { useEffect, useMemo, useState } from "react";
import {
  Ticket,
  Clock3,
  UserX,
  AlertTriangle,
  RefreshCw,
  Search,
  RotateCcw
} from "lucide-react";

import {
  getAllTickets,
  getDashboard,
  getAgents,
  assignTicket
} from "../../services/adminService";

import StatusBadge from "../../components/StatusBadge";
import PriorityBadge from "../../components/PriorityBadge";
import "./Tickets.css";

const Tickets = () => {
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState({});
  const [agents, setAgents] = useState([]);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [agentId, setAgentId] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [assigning, setAssigning] = useState(null);
  const [error, setError] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const totalPages = Math.max(1, Math.ceil(tickets.length / pageSize));

  const paginatedTickets = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return tickets.slice(start, start + pageSize);
  }, [tickets, currentPage, pageSize]);

  const startItem = tickets.length === 0
    ? 0
    : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, tickets.length);

  const loadData = async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      const [ticketData, agentData, dashboardData] = await Promise.all([
        getAllTickets(),
        getAgents(),
        getDashboard()
      ]);

      setTickets(ticketData.tickets || []);
      setAgents(agentData.agents || []);
      setStats(dashboardData.stats || {});
      setCurrentPage(1);
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Unable to load tickets."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadTickets = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAllTickets({
        search,
        status,
        priority,
        agentId
      });

      setTickets(data.tickets || []);
      setCurrentPage(1);
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Unable to load tickets."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (ticketId, selectedAgentId) => {
    if (!selectedAgentId) return;

    try {
      setAssigning(ticketId);
      setError("");

      await assignTicket(ticketId, Number(selectedAgentId));
      await loadTickets();
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Unable to assign ticket."
      );
    } finally {
      setAssigning(null);
    }
  };

  const handleSearch = (event) => {
    event.preventDefault();
    loadTickets();
  };

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    setPriority("");
    setAgentId("");
    setCurrentPage(1);

    (async () => {
      try {
        setLoading(true);
        setError("");
        const data = await getAllTickets();
        setTickets(data.tickets || []);
      } catch (err) {
        console.error(err);
        setError(
          err.response?.data?.message || "Unable to load tickets."
        );
      } finally {
        setLoading(false);
      }
    })();
  };

  return (
    <div className="page rf-ticket-page">
      <section className="rf-ticket-stats">
        <article className="rf-ticket-stat">
          <div className="rf-ticket-stat-icon rf-stat-open">
            <Ticket size={18} />
          </div>
          <div>
            <span>Open tickets</span>
            <strong>{stats.openTickets ?? 0}</strong>
          </div>
        </article>

        <article className="rf-ticket-stat">
          <div className="rf-ticket-stat-icon rf-stat-pending">
            <Clock3 size={18} />
          </div>
          <div>
            <span>Pending tickets</span>
            <strong>{stats.pendingTickets ?? 0}</strong>
          </div>
        </article>

        <article className="rf-ticket-stat">
          <div className="rf-ticket-stat-icon rf-stat-unassigned">
            <UserX size={18} />
          </div>
          <div>
            <span>Unassigned</span>
            <strong>{stats.unassignedTickets ?? 0}</strong>
          </div>
        </article>

        <article className="rf-ticket-stat">
          <div className="rf-ticket-stat-icon rf-stat-priority">
            <AlertTriangle size={18} />
          </div>
          <div>
            <span>High priority</span>
            <strong>{stats.highPriorityTickets ?? 0}</strong>
          </div>
        </article>
      </section>

      <section className="rf-ticket-workspace">
        <form className="rf-ticket-filters" onSubmit={handleSearch}>
          <div className="rf-ticket-search">
            <Search size={17} />
            <input
              type="search"
              aria-label="Search tickets"
              placeholder="Search by ticket, subject or customer..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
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
            onChange={(event) => setPriority(event.target.value)}
          >
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>

          <select
            aria-label="Filter by agent"
            value={agentId}
            onChange={(event) => setAgentId(event.target.value)}
          >
            <option value="">All agents</option>
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>

          <button type="submit" className="rf-ticket-apply">
            Apply filters
          </button>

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

        <div className="rf-ticket-list-heading">
          <div>
            <h2>All tickets</h2>
            <span>
              {loading ? "Updating ticket list..." : `${tickets.length} tickets found`}
            </span>
          </div>

          <button
            type="button"
            className="rf-ticket-refresh"
            onClick={() => loadData(true)}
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
          <div className="rf-ticket-state">Loading tickets...</div>
        ) : tickets.length === 0 ? (
          <div className="rf-ticket-state">
            <Ticket size={30} />
            <strong>No tickets found</strong>
            <span>Try changing your filters or clearing the search.</span>
            <button type="button" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        ) : (
          <div className="rf-ticket-table-wrap">
            <table className="rf-ticket-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Customer</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned agent</th>
                </tr>
              </thead>

              <tbody>
                {paginatedTickets.map((ticket) => {
                  const matchingAgents = agents.filter(
                    (agent) =>
                      String(agent.id) === String(ticket.agent_id) ||
                      (
                        agent.functional_area === ticket.functional_area &&
                        agent.availability === "available"
                      )
                  );

                  const hasAvailableAgent = agents.some(
                    (agent) =>
                      agent.functional_area === ticket.functional_area &&
                      agent.availability === "available"
                  );

                  return (
                    <tr key={ticket.id}>
                      <td className="rf-ticket-main-cell">
                        <strong>#{ticket.id} · {ticket.subject}</strong>
                        <span>
                          {ticket.category || "General"} ·{" "}
                          {ticket.functional_area || "Area not selected"}
                        </span>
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
                        <div className="rf-ticket-agent-control">
                          <select
                            aria-label={`Assign agent for ticket ${ticket.id}`}
                            value={ticket.agent_id || ""}
                            onChange={(event) =>
                              handleAssign(ticket.id, event.target.value)
                            }
                            disabled={assigning === ticket.id}
                          >
                            <option value="">Unassigned</option>
                            {matchingAgents.map((agent) => (
                              <option key={agent.id} value={agent.id}>
                                {agent.name}
                                {agent.availability !== "available"
                                  ? " (currently assigned)"
                                  : ""}
                              </option>
                            ))}
                            {!hasAvailableAgent && !ticket.agent_id && (
                              <option value="" disabled>
                                No available matching agents
                              </option>
                            )}
                          </select>
                          {assigning === ticket.id && (
                            <small>Saving assignment...</small>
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

        {!loading && tickets.length > 0 && (
          <div className="rf-ticket-pagination">
            <span>
              Showing <strong>{startItem}–{endItem}</strong> of{" "}
              <strong>{tickets.length}</strong>
            </span>

            <div className="rf-ticket-pagination-actions">
              <label htmlFor="ticket-page-size">Rows</label>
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

export default Tickets;
