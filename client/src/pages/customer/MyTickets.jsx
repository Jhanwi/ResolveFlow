import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Search, Plus, X, Ticket, Clock3, CheckCircle2,
  AlertCircle, CalendarDays, ChevronLeft, ChevronRight,
  RefreshCw, Paperclip, FileText, SlidersHorizontal
} from "lucide-react";
import {
  createTicket,
  getMyTickets,
  getFunctionalAreas
} from "../../services/ticketService";
import StatusBadge from "../../components/StatusBadge";
import PriorityBadge from "../../components/PriorityBadge";
import "./CustomerPages.css";

const PAGE_SIZE = 7;

const formatDate = (value) => {
  if (!value) return "Date unavailable";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
};

const MyTickets = ({ embedded = false, showAll = false, onViewAll, tickets: suppliedTickets = [], onTicketsChanged, createFormOpen = false, onCloseCreateForm }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [localTickets, setLocalTickets] = useState([]);
  const tickets = embedded ? suppliedTickets : localTickets;
  const [loading, setLoading] = useState(!embedded);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);

  const [localShowCreateForm, setLocalShowCreateForm] = useState(
    searchParams.get("create") === "1"
  );
  const showCreateForm = embedded ? createFormOpen : localShowCreateForm;
  const setShowCreateForm = embedded
    ? (open) => { if (!open) onCloseCreateForm?.(); }
    : setLocalShowCreateForm;

  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [functionalAreas, setFunctionalAreas] = useState([]);
  const [functionalArea, setFunctionalArea] = useState("");
  const [areasLoading, setAreasLoading] = useState(true);
  const [priority, setPriority] = useState("medium");
  const [attachment, setAttachment] = useState(null);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");

  const loadTickets = async (quiet = false) => {
    try {
      if (quiet) setRefreshing(true);
      else setLoading(true);

      setError("");
      if (embedded) {
        if (onTicketsChanged) await onTicketsChanged();
      } else {
        const result = await getMyTickets();
        setLocalTickets(Array.isArray(result.tickets) ? result.tickets : []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load your tickets.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!embedded) loadTickets();
  }, [embedded]);

  useEffect(() => {
    const loadAreas = async () => {
      try {
        const data = await getFunctionalAreas();
        setFunctionalAreas(data.functionalAreas || []);
      } catch (err) {
        setFormError(
          err.response?.data?.message || "Unable to load functional areas."
        );
      } finally {
        setAreasLoading(false);
      }
    };

    loadAreas();
  }, []);

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();
    const now = new Date();

    return tickets
      .filter((ticket) => {
        const searchableText = [
          ticket.id,
          ticket.subject,
          ticket.category,
          ticket.functional_area,
          ticket.description,
          ticket.status,
          ticket.priority
        ].join(" ").toLowerCase();

        if (query && !searchableText.includes(query)) return false;

        if (
          statusFilter !== "all" &&
          String(ticket.status || "").toLowerCase() !== statusFilter
        ) return false;

        if (
          priorityFilter !== "all" &&
          String(ticket.priority || "").toLowerCase() !== priorityFilter
        ) return false;

        if (dateFilter !== "all") {
          const created = new Date(ticket.created_at);
          const days = Number(dateFilter);
          const cutoff = new Date(now);
          cutoff.setDate(cutoff.getDate() - days);

          if (Number.isNaN(created.getTime()) || created < cutoff) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [tickets, search, statusFilter, priorityFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const visibleTickets = embedded && !showAll
    ? filteredTickets.slice(0, 7)
    : filteredTickets.slice(startIndex, startIndex + pageSize);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, priorityFilter, dateFilter, pageSize]);

  const openTickets = tickets.filter(
    (ticket) => !["resolved", "closed"].includes(String(ticket.status).toLowerCase())
  ).length;

  const resolvedTickets = tickets.filter(
    (ticket) => ["resolved", "closed"].includes(String(ticket.status).toLowerCase())
  ).length;

  const handleCreateTicket = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!functionalArea) {
      setFormError("Please select a functional area.");
      return;
    }

    if (!subject.trim() || !description.trim()) {
      setFormError("Subject and description are required.");
      return;
    }

    try {
      setCreating(true);

      const formData = new FormData();
      formData.append("subject", subject.trim());
      formData.append("description", description.trim());
      formData.append("category", category);
      formData.append("functional_area", functionalArea);
      formData.append("priority", priority);

      if (attachment) {
        formData.append("attachment", attachment);
      }

      const data = await createTicket(formData);
      if (embedded) {
        if (onTicketsChanged) await onTicketsChanged();
        onCloseCreateForm?.();
        setSubject("");
        setDescription("");
        setCategory("");
        setFunctionalArea("");
        setPriority("medium");
        setAttachment(null);
      } else {
        navigate(`/tickets/${data.ticket.id}`);
      }
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Unable to create ticket. Please try again."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setAttachment(null);
      return;
    }

    const allowedTypes = ["image/png", "image/jpeg", "application/pdf"];

    if (!allowedTypes.includes(file.type)) {
      setFormError("Only PNG, JPG, JPEG and PDF files are allowed.");
      event.target.value = "";
      setAttachment(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError("File size must be 5 MB or less.");
      event.target.value = "";
      setAttachment(null);
      return;
    }

    setFormError("");
    setAttachment(file);
  };

  const closeCreateForm = () => {
    setShowCreateForm(false);
    setFormError("");
    if (!embedded) setSearchParams({});
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setPriorityFilter("all");
    setDateFilter("all");
    setPage(1);
  };

  return (
    <div className={`rf-customer-page rf-customer-tickets${embedded ? " rf-tickets-embedded" : ""}`}>
      {!embedded && <div className="rf-customer-page-header rf-tickets-header">
        <div>
          <span className="rf-customer-eyebrow">SUPPORT CENTER</span>
          <h1>My Tickets</h1>
          <p>Raise a request, follow its progress and stay updated with your support team.</p>
        </div>

        <div className="rf-tickets-header-actions">
          <button
            type="button"
            className="rf-tickets-refresh"
            onClick={() => loadTickets(true)}
            disabled={loading || refreshing}
            title="Refresh tickets"
          >
            <RefreshCw size={16} className={refreshing ? "rf-spinning" : ""} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="rf-tickets-create-button"
            onClick={() => {
              setShowCreateForm(true);
              setSearchParams({ create: "1" });
            }}
          >
            <Plus size={18} />
            Create Ticket
          </button>
        </div>
      </div>}

      {!embedded && <div className="rf-tickets-overview">
        <div className="rf-tickets-overview-card">
          <span className="rf-tickets-overview-icon total"><Ticket size={19} /></span>
          <div><small>Total requests</small><strong>{tickets.length}</strong></div>
        </div>
        <div className="rf-tickets-overview-card">
          <span className="rf-tickets-overview-icon active"><Clock3 size={19} /></span>
          <div><small>In progress</small><strong>{openTickets}</strong></div>
        </div>
        <div className="rf-tickets-overview-card">
          <span className="rf-tickets-overview-icon resolved"><CheckCircle2 size={19} /></span>
          <div><small>Resolved</small><strong>{resolvedTickets}</strong></div>
        </div>
      </div>}

      {showCreateForm && (
        <div
          className={embedded ? "rf-ticket-drawer-backdrop" : undefined}
          onClick={embedded ? closeCreateForm : undefined}
        >
        <section
          className={embedded ? "rf-ticket-drawer" : "rf-customer-panel rf-ticket-create-panel"}
          onClick={embedded ? (event) => event.stopPropagation() : undefined}
          role={embedded ? "dialog" : undefined}
          aria-modal={embedded ? "true" : undefined}
          aria-label={embedded ? "Create a support ticket" : undefined}
        >
          <div className="rf-ticket-form-heading">
            <div>
              <span className="rf-customer-eyebrow">NEW SUPPORT REQUEST</span>
              <h2>Create a ticket</h2>
              <p>Share the details below so our support team can help you.</p>
            </div>
            <button
              type="button"
              className="rf-ticket-close-button"
              onClick={closeCreateForm}
              aria-label="Close create ticket form"
            >
              <X size={19} />
            </button>
          </div>

          <form className="rf-ticket-create-form" onSubmit={handleCreateTicket}>
            <div className="rf-ticket-form-grid">
              <label className="rf-ticket-field rf-ticket-field-wide">
                <span>Subject <b>*</b></span>
                <input
                  type="text"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="Briefly describe your issue"
                  disabled={creating}
                  required
                />
              </label>

              <label className="rf-ticket-field">
                <span>Category</span>
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  disabled={creating}
                >
                  <option value="">Select category</option>
                  <option value="billing">Billing</option>
                  <option value="technical">Technical</option>
                  <option value="account">Account</option>
                  <option value="general">General</option>
                </select>
              </label>

              <label className="rf-ticket-field">
                <span>Functional area <b>*</b></span>
                <select
                  value={functionalArea}
                  onChange={(event) => setFunctionalArea(event.target.value)}
                  disabled={creating || areasLoading}
                  required
                >
                  <option value="">
                    {areasLoading ? "Loading areas..." : "Select functional area"}
                  </option>
                  {functionalAreas.map((area) => (
                    <option key={area.id} value={area.name}>{area.name}</option>
                  ))}
                </select>
              </label>

              <label className="rf-ticket-field">
                <span>Priority</span>
                <select
                  value={priority}
                  onChange={(event) => setPriority(event.target.value)}
                  disabled={creating}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </label>

              <label className="rf-ticket-field rf-ticket-field-wide">
                <span>Description <b>*</b></span>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Explain what happened, what you expected and any steps you've already tried..."
                  rows={5}
                  disabled={creating}
                  required
                />
              </label>

              <div className="rf-ticket-field rf-ticket-field-wide">
                <span>Attachment</span>
                <label className="rf-ticket-upload">
                  <Paperclip size={18} />
                  <span>{attachment ? attachment.name : "Choose an image or PDF"}</span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.pdf"
                    onChange={handleFileChange}
                    disabled={creating}
                  />
                </label>
                <small className="rf-ticket-field-hint">PNG, JPG, JPEG or PDF · Maximum 5 MB</small>
              </div>
            </div>

            {formError && (
              <div className="rf-ticket-form-error">
                <AlertCircle size={17} />
                {formError}
              </div>
            )}

            <div className="rf-ticket-form-actions">
              <button type="button" className="rf-ticket-cancel-button" onClick={closeCreateForm} disabled={creating}>
                Cancel
              </button>
              <button type="submit" className="rf-tickets-create-button" disabled={creating || areasLoading}>
                {creating ? "Submitting..." : <><Plus size={17} /> Submit ticket</>}
              </button>
            </div>
          </form>
        </section>
        </div>
      )}

      <section className="rf-customer-panel rf-ticket-list-panel">
        <div className="rf-ticket-list-heading">
          <div>
            <h2>{embedded && !showAll ? "Recent support requests" : "Your support requests"}</h2>
            {(!embedded || showAll) && <p>Search and filter your tickets to find the request you need.</p>}
          </div>
          <div className="rf-ticket-result-actions">
            <span className="rf-ticket-result-count">{filteredTickets.length} found</span>
            {embedded && !showAll && (
              <button type="button" className="rf-customer-dashboard-link" onClick={onViewAll}>View all</button>
            )}
            {embedded && showAll && (
              <button type="button" className="rf-customer-dashboard-link" onClick={onViewAll}>Back to recent</button>
            )}
          </div>
        </div>

        {(!embedded || showAll) && <div className="rf-ticket-toolbar">
          <label className="rf-ticket-search">
            <Search size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by ticket ID, subject, category..."
              aria-label="Search tickets"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Clear search">
                <X size={16} />
              </button>
            )}
          </label>

          <div className="rf-ticket-filter-controls">
            <label>
              <SlidersHorizontal size={15} />
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
                <option value="all">All statuses</option>
                <option value="open">Open</option>
                <option value="in_progress">In progress</option>
                <option value="pending">Pending</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </label>

            <label>
              <select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} aria-label="Filter by priority">
                <option value="all">All priorities</option>
                <option value="low">Low priority</option>
                <option value="medium">Medium priority</option>
                <option value="high">High priority</option>
                <option value="critical">Critical</option>
              </select>
            </label>

            <label>
              <CalendarDays size={15} />
              <select value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} aria-label="Filter by date">
                <option value="all">Any time</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </select>
            </label>
          </div>
        </div>}

        {(!embedded || showAll) && (search || statusFilter !== "all" || priorityFilter !== "all" || dateFilter !== "all") && (
          <div className="rf-ticket-filter-summary">
            <span>Filters applied</span>
            <button type="button" onClick={clearFilters}>Clear all <X size={14} /></button>
          </div>
        )}

        {error && (
          <div className="rf-customer-error">
            <AlertCircle size={17} /> {error}
            <button type="button" onClick={() => loadTickets()}>Try again</button>
          </div>
        )}

        {loading ? (
          <div className="rf-customer-loading">Loading your tickets...</div>
        ) : filteredTickets.length === 0 ? (
          <div className="rf-ticket-empty">
            <span><FileText size={27} /></span>
            <h3>{tickets.length ? "No matching tickets" : "No tickets yet"}</h3>
            <p>
              {tickets.length
                ? "Try changing your search or filters to find a ticket."
                : "When you submit a support request, it will appear here."}
            </p>
            {tickets.length ? (
              <button type="button" className="rf-ticket-cancel-button" onClick={clearFilters}>Clear filters</button>
            ) : (
              <button type="button" className="rf-tickets-create-button" onClick={() => setShowCreateForm(true)}>
                <Plus size={17} /> Create your first ticket
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="rf-ticket-table-wrap">
              <table className="rf-ticket-table">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Subject</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTickets.map((ticket) => (
                    <tr key={ticket.id}>
                      <td><span className="rf-ticket-id">#{ticket.id}</span></td>
                      <td>
                        <div className="rf-ticket-subject-cell">
                          <strong>{ticket.subject || "Untitled request"}</strong>
                          <small>{ticket.functional_area || ticket.category || "General"}</small>
                        </div>
                      </td>
                      <td><PriorityBadge priority={ticket.priority} /></td>
                      <td><StatusBadge status={ticket.status} /></td>
                      <td><span className="rf-ticket-date">{formatDate(ticket.created_at)}</span></td>
                      <td>
                        <Link to={`/tickets/${ticket.id}`} className="rf-ticket-view-link">
                          View details <ChevronRight size={15} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(!embedded || showAll) && <div className="rf-ticket-pagination">
              <span>
                Showing <strong>{startIndex + 1}–{Math.min(startIndex + pageSize, filteredTickets.length)}</strong> of <strong>{filteredTickets.length}</strong>
              </span>

              <div className="rf-ticket-pagination-controls">
                <label>
                  Rows
                  <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                    <option value={7}>7</option>
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={25}>25</option>
                  </select>
                </label>

                <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1} aria-label="Previous page">
                  <ChevronLeft size={17} /> Previous
                </button>
                <span className="rf-ticket-page-number">{currentPage} / {totalPages}</span>
                <button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={currentPage === totalPages} aria-label="Next page">
                  Next <ChevronRight size={17} />
                </button>
              </div>
            </div>}
          </>
        )}
      </section>
    </div>
  );
};

export default MyTickets;
