import { API_BASE_URL } from "../../services/api";
import { useEffect, useMemo, useState } from "react";
import {
  Users,
  Ticket,
  CircleCheck,
  Star,
  Search,
  Download,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Clock
} from "lucide-react";

import { getCustomers } from "../../services/adminService";
import "./Customers.css";

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

const statusClass = (status = "") =>
  status.toLowerCase().replaceAll("_", "-");

const Customers = () => {
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [customerFilter, setCustomerFilter] = useState("all");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  const [expandedCustomer, setExpandedCustomer] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadCustomers = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getCustomers();

      setCustomers(data.customers || []);
      setSummary(data.summary || {});
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Unable to load customers"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const filteredCustomers = useMemo(() => {
    let result = [...customers];

    const searchValue = search.trim().toLowerCase();

    if (searchValue) {
      result = result.filter(
        (customer) =>
          customer.name?.toLowerCase().includes(searchValue) ||
          customer.email?.toLowerCase().includes(searchValue)
      );
    }

    if (customerFilter === "with-tickets") {
      result = result.filter(
        (customer) => Number(customer.total_tickets) > 0
      );
    } else if (customerFilter === "without-tickets") {
      result = result.filter(
        (customer) => Number(customer.total_tickets) === 0
      );
    }

    if (ratingFilter === "rated") {
      result = result.filter(
        (customer) => Number(customer.review_count) > 0
      );
    } else if (ratingFilter === "unrated") {
      result = result.filter(
        (customer) => Number(customer.review_count) === 0
      );
    } else if (ratingFilter === "high") {
      result = result.filter(
        (customer) => Number(customer.average_rating) >= 4
      );
    }

    if (sortBy === "oldest") {
      result.sort(
        (a, b) => new Date(a.created_at) - new Date(b.created_at)
      );
    } else if (sortBy === "name") {
      result.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "tickets") {
      result.sort(
        (a, b) =>
          Number(b.total_tickets) - Number(a.total_tickets)
      );
    } else {
      result.sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at)
      );
    }

    return result;
  }, [customers, search, customerFilter, ratingFilter, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [search, customerFilter, ratingFilter, sortBy, pageSize]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredCustomers.length / pageSize)
  );

  const paginatedCustomers = filteredCustomers.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const exportCSV = () => {
    const headers = [
      "Customer",
      "Email",
      "Total Tickets",
      "Open Tickets",
      "In Progress",
      "Resolved Tickets",
      "Assigned Agents",
      "Average Rating",
      "Review Count",
      "Joined On"
    ];

    const rows = filteredCustomers.map((customer) => [
      customer.name,
      customer.email,
      customer.total_tickets,
      customer.open_tickets,
      customer.in_progress_tickets,
      customer.resolved_tickets,
      (customer.assigned_agents || [])
        .map((agent) => agent.name)
        .join("; "),
      customer.review_count > 0
        ? customer.average_rating
        : "Not rated",
      customer.review_count,
      formatDate(customer.created_at)
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) =>
            `"${String(value ?? "").replaceAll('"', '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "resolveflow-customers.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const renderPagination = () => {
    const start =
      filteredCustomers.length === 0
        ? 0
        : (page - 1) * pageSize + 1;

    const end = Math.min(
      page * pageSize,
      filteredCustomers.length
    );

    return (
      <div className="customers-pagination">
        <div className="customers-pagination-info">
          Showing <strong>{start}–{end}</strong> of{" "}
          <strong>{filteredCustomers.length}</strong> customers

          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            aria-label="Customers per page"
          >
            <option value={5}>5 / page</option>
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>

        <div className="customers-pagination-buttons">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage((current) => current - 1)}
          >
            <ChevronLeft size={16} />
            Previous
          </button>

          <span>
            Page {page} of {totalPages}
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="page customers-page">

      {error && (
        <div className="form-message error">
          {error}
        </div>
      )}

      <div className="customers-stats">
        <div className="customer-stat-card stat-blue">
          <div className="customer-stat-icon">
            <Users size={22} />
          </div>
          <div>
            <strong>{summary.total_customers ?? 0}</strong>
            <span>Total Customers</span>
          </div>
        </div>

        <div className="customer-stat-card stat-green">
          <div className="customer-stat-icon">
            <Ticket size={22} />
          </div>
          <div>
            <strong>{summary.total_tickets ?? 0}</strong>
            <span>Total Tickets</span>
          </div>
        </div>

        <div className="customer-stat-card stat-purple">
          <div className="customer-stat-icon">
            <CircleCheck size={22} />
          </div>
          <div>
            <strong>{summary.resolved_tickets ?? 0}</strong>
            <span>Resolved Tickets</span>
          </div>
        </div>

        <div className="customer-stat-card stat-orange">
          <div className="customer-stat-icon">
            <Star size={22} />
          </div>
          <div>
            <strong>
              {Number(summary.average_rating || 0).toFixed(1)} / 5
            </strong>
            <span>Average Rating</span>
          </div>
        </div>
      </div>

      <div className="customers-toolbar">
        <div className="customers-search">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          value={customerFilter}
          onChange={(e) => setCustomerFilter(e.target.value)}
          aria-label="Filter customers"
        >
          <option value="all">All Customers</option>
          <option value="with-tickets">With Tickets</option>
          <option value="without-tickets">Without Tickets</option>
        </select>

        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          aria-label="Filter ratings"
        >
          <option value="all">All Ratings</option>
          <option value="rated">Rated</option>
          <option value="unrated">Not Rated</option>
          <option value="high">4+ Stars</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sort customers"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="name">Name A–Z</option>
          <option value="tickets">Most Tickets</option>
        </select>

        <button
          type="button"
          className="customers-export-button"
          onClick={exportCSV}
        >
          <Download size={16} />
          Export CSV
        </button>
      </div>

      {loading ? (
        <div className="customers-loading">
          Loading customer accounts...
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="customers-empty">
          <Users size={32} />
          <h3>No customers found</h3>
          <p>Try changing your search or filters.</p>
        </div>
      ) : (
        <>
          <div className="customers-table-wrap">
            <table className="customers-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Email</th>
                  <th>Total Tickets</th>
                  <th>Open</th>
                  <th>Resolved</th>
                  <th>Assigned Agent(s)</th>
                  <th>Rating</th>
                  <th>Joined On</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {paginatedCustomers.map((customer) => {
                  const isExpanded =
                    expandedCustomer === customer.id;

                  const agents = customer.assigned_agents || [];
                  const tickets = customer.tickets || [];

                  return (
                    <>
                      <tr
                        className="customer-main-row"
                        key={customer.id}
                      >
                        <td>
                          <div className="customer-name-cell">
                            <button
                              type="button"
                              className="customer-expand-button"
                              onClick={() =>
                                setExpandedCustomer(
                                  isExpanded ? null : customer.id
                                )
                              }
                              aria-label={
                                isExpanded
                                  ? "Collapse customer details"
                                  : "Expand customer details"
                              }
                            >
                              {isExpanded ? (
                                <ChevronDown size={17} />
                              ) : (
                                <ChevronRight size={17} />
                              )}
                            </button>

                            <div className="customer-avatar">
                              {customer.avatar_url ? (
                                <img
                                  src={`${API_BASE_URL}${customer.avatar_url}`}
                                  alt={customer.name}
                                />
                              ) : (
                                getInitials(customer.name)
                              )}
                            </div>

                            <strong>{customer.name}</strong>
                          </div>
                        </td>

                        <td className="customer-email">
                          {customer.email}
                        </td>

                        <td>
                          <span className="customer-count">
                            {customer.total_tickets}
                          </span>
                        </td>

                        <td>
                          <span className="customer-count count-open">
                            {customer.open_tickets}
                          </span>
                        </td>

                        <td>
                          <span className="customer-count count-resolved">
                            {customer.resolved_tickets}
                          </span>
                        </td>

                        <td>
                          {agents.length > 0 ? (
                            <div className="customer-agent-list">
                              {agents.slice(0, 2).map((agent) => (
                                <div
                                  className="customer-agent"
                                  key={agent.id}
                                >
                                  <span className="agent-avatar-small">
                                    {agent.avatar_url ? (
                                      <img
                                        src={`${API_BASE_URL}${agent.avatar_url}`}
                                        alt={agent.name}
                                      />
                                    ) : (
                                      getInitials(agent.name)
                                    )}
                                  </span>
                                  <span>{agent.name}</span>
                                </div>
                              ))}
                              {agents.length > 2 && (
                                <small>
                                  +{agents.length - 2} more
                                </small>
                              )}
                            </div>
                          ) : (
                            <span className="customer-muted">
                              Not assigned
                            </span>
                          )}
                        </td>

                        <td>
                          {Number(customer.review_count) > 0 ? (
                            <div className="customer-rating">
                              <span>
                                <Star size={15} fill="currentColor" />
                                {Number(customer.average_rating).toFixed(1)}
                              </span>
                              <small>
                                ({customer.review_count} reviews)
                              </small>
                            </div>
                          ) : (
                            <span className="customer-muted">
                              Not rated
                            </span>
                          )}
                        </td>

                        <td>{formatDate(customer.created_at)}</td>

                        <td>
                          <button
                            type="button"
                            className="customer-details-button"
                            onClick={() =>
                              setExpandedCustomer(
                                isExpanded ? null : customer.id
                              )
                            }
                          >
                            {isExpanded ? "Hide" : "View Details"}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr
                          className="customer-expanded-row"
                          key={`${customer.id}-details`}
                        >
                          <td colSpan="9">
                            <div className="customer-expanded-content">
                              <div className="customer-ticket-summary">
                                <h4>
                                  <Ticket size={16} />
                                  Ticket Summary
                                </h4>

                                <div>
                                  <span>Open</span>
                                  <strong>{customer.open_tickets}</strong>
                                </div>

                                <div>
                                  <span>In Progress</span>
                                  <strong>
                                    {customer.in_progress_tickets}
                                  </strong>
                                </div>

                                <div>
                                  <span>Resolved</span>
                                  <strong>
                                    {customer.resolved_tickets}
                                  </strong>
                                </div>

                                <div className="summary-total">
                                  <span>Total Tickets</span>
                                  <strong>{customer.total_tickets}</strong>
                                </div>
                              </div>

                              <div className="customer-ticket-history">
                                <h4>
                                  <Clock size={16} />
                                  Ticket History
                                </h4>

                                {tickets.length === 0 ? (
                                  <p className="customer-muted">
                                    This customer has not created any tickets yet.
                                  </p>
                                ) : (
                                  <div className="customer-history-scroll">
                                    <table>
                                      <thead>
                                        <tr>
                                          <th>Ticket</th>
                                          <th>Subject</th>
                                          <th>Priority</th>
                                          <th>Status</th>
                                          <th>Assigned To</th>
                                          <th>Created On</th>
                                          <th>Rating</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {tickets.map((ticket) => (
                                          <tr key={ticket.id}>
                                            <td>#{ticket.id}</td>
                                            <td>{ticket.subject}</td>
                                            <td>
                                              <span className={`ticket-priority priority-${ticket.priority}`}>
                                                {ticket.priority}
                                              </span>
                                            </td>
                                            <td>
                                              <span className={`ticket-status status-${statusClass(ticket.status)}`}>
                                                {ticket.status?.replaceAll("_", " ")}
                                              </span>
                                            </td>
                                            <td>
                                              {ticket.agent_name || "Unassigned"}
                                            </td>
                                            <td>
                                              {formatDate(ticket.created_at)}
                                            </td>
                                            <td>
                                              {ticket.rating
                                                ? `★ ${ticket.rating}/5`
                                                : "—"}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>

                              <div className="customer-rating-panel">
                                <h4>
                                  <Star size={16} />
                                  Customer Rating
                                </h4>

                                {Number(customer.review_count) > 0 ? (
                                  <>
                                    <strong>
                                      {Number(customer.average_rating).toFixed(1)}
                                      <small> / 5</small>
                                    </strong>
                                    <div className="customer-rating-stars">
                                      {"★".repeat(
                                        Math.round(Number(customer.average_rating))
                                      )}
                                      {"☆".repeat(
                                        5 - Math.round(Number(customer.average_rating))
                                      )}
                                    </div>
                                    <p>
                                      Based on {customer.review_count} reviews
                                    </p>
                                  </>
                                ) : (
                                  <p>No customer reviews yet.</p>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>

          {renderPagination()}
        </>
      )}
    </div>
  );
};

export default Customers;
