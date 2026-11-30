import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getSlaBreaches,
  getSlaPolicies,
  createSlaPolicy,
  updateSlaPolicy
} from "../../services/adminService";
import "./SlaManagement.css";

const PRIORITIES = ["critical", "high", "medium", "low"];

const formatDuration = (minutes) => {
  const value = Number(minutes);
  if (!Number.isFinite(value) || value <= 0) return "—";

  const days = Math.floor(value / 1440);
  const hours = Math.floor((value % 1440) / 60);
  const mins = value % 60;

  return [
    days ? `${days}d` : "",
    hours ? `${hours}h` : "",
    mins ? `${mins}m` : ""
  ].filter(Boolean).join(" ") || "0m";
};

const formatDate = (value) => {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short"
  });
};

const getTicketSlaStatus = (ticket, now) => {
  const responseDue = ticket.response_due_at
    ? new Date(ticket.response_due_at)
    : null;
  const resolutionDue = ticket.resolution_due_at
    ? new Date(ticket.resolution_due_at)
    : null;
  const firstResponse = ticket.first_response_at
    ? new Date(ticket.first_response_at)
    : null;

  const responsePending = !firstResponse && responseDue;
  const responseBreached =
    responsePending && !Number.isNaN(responseDue.getTime()) &&
    responseDue < now;
  const resolutionBreached =
    resolutionDue && !Number.isNaN(resolutionDue.getTime()) &&
    resolutionDue < now;

  if (responseBreached || resolutionBreached) return "breached";

  const riskLimit = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const responseAtRisk =
    responsePending && !Number.isNaN(responseDue.getTime()) &&
    responseDue <= riskLimit;
  const resolutionAtRisk =
    resolutionDue && !Number.isNaN(resolutionDue.getTime()) &&
    resolutionDue <= riskLimit;

  if (responseAtRisk || resolutionAtRisk) return "at-risk";
  return "on-track";
};

const SlaManagement = () => {
  const [policies, setPolicies] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [priority, setPriority] = useState("low");
  const [responseMinutes, setResponseMinutes] = useState("");
  const [resolutionMinutes, setResolutionMinutes] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [showPolicyDrawer, setShowPolicyDrawer] = useState(false);


  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [dateRange, setDateRange] = useState("all");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [policyData, ticketData] = await Promise.all([
        getSlaPolicies(),
        getSlaBreaches()
      ]);

      setPolicies(policyData.policies || []);
      setTickets(ticketData.tickets || []);
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message ||
        "Unable to load SLA management data. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const classifiedTickets = useMemo(() => {
    const now = new Date();

    return tickets.map((ticket) => ({
      ...ticket,
      slaStatus: getTicketSlaStatus(ticket, now)
    }));
  }, [tickets]);

  const counts = useMemo(() => ({
    breached: classifiedTickets.filter((t) => t.slaStatus === "breached").length,
    atRisk: classifiedTickets.filter((t) => t.slaStatus === "at-risk").length,
    onTrack: classifiedTickets.filter((t) => t.slaStatus === "on-track").length
  }), [classifiedTickets]);

  const filteredTickets = useMemo(() => {
    const term = search.trim().toLowerCase();

    return classifiedTickets.filter((ticket) => {
      const matchesSearch = !term || [
        ticket.id,
        ticket.subject,
        ticket.customer_name,
        ticket.agent_name
      ].some((value) => String(value || "").toLowerCase().includes(term));

      const matchesStatus =
        statusFilter === "all" || ticket.slaStatus === statusFilter;
      const matchesPriority =
        priorityFilter === "all" || ticket.priority === priorityFilter;

      const createdAt = ticket.created_at ? new Date(ticket.created_at) : null;
      const days = dateRange === "7" ? 7 : dateRange === "14" ? 14 : dateRange === "30" ? 30 : null;
      const cutoff = days === null ? null : new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      const matchesDate =
        !cutoff || (createdAt && !Number.isNaN(createdAt.getTime()) && createdAt >= cutoff);

      return matchesSearch && matchesStatus && matchesPriority && matchesDate;
    });
  }, [classifiedTickets, search, statusFilter, priorityFilter, dateRange]);

  const totalPages = Math.ceil(filteredTickets.length / pageSize);
  const paginatedTickets = filteredTickets.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const resetForm = () => {
    setPriority("low");
    setResponseMinutes("");
    setResolutionMinutes("");
    setEditingId(null);
  };

  const handlePriorityChange = (value) => {
    setPriority(value);
    const existing = policies.find((policy) => policy.priority === value);

    if (existing) {
      setEditingId(existing.id);
      setResponseMinutes(String(existing.response_minutes));
      setResolutionMinutes(String(existing.resolution_minutes));
    } else {
      setEditingId(null);
      setResponseMinutes("");
      setResolutionMinutes("");
    }
  };

  const startEdit = (policy) => {
    setPriority(policy.priority);
    setResponseMinutes(String(policy.response_minutes));
    setResolutionMinutes(String(policy.resolution_minutes));
    setEditingId(policy.id);
    setSuccess("");
    setError("");
    setShowPolicyDrawer(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const response = Number(responseMinutes);
    const resolution = Number(resolutionMinutes);

    if (
      !Number.isInteger(response) || response < 1 ||
      !Number.isInteger(resolution) || resolution < 1
    ) {
      setError("Enter valid positive whole numbers for both SLA targets.");
      return;
    }

    if (response > resolution) {
      setError("Response target should not exceed the resolution target.");
      return;
    }

    try {
      setSaving(true);

      const policyData = {
        priority,
        responseMinutes: response,
        resolutionMinutes: resolution
      };

      if (editingId) {
        await updateSlaPolicy(editingId, policyData);
        setSuccess("SLA policy updated successfully.");
      } else {
        await createSlaPolicy(policyData);
        setSuccess("SLA policy created successfully.");
      }

      resetForm();
      setShowPolicyDrawer(false);
      await loadData();
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Unable to save SLA policy."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadTemplate = () => {
    const csvTemplate = [
      "customer_email,subject,description,category,functional_area,priority",
      "customer@example.com,Login issue,Unable to log in,Technical,Authentication,high"
    ].join("\\n");

    const blob = new Blob([csvTemplate], {
      type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sla-ticket-import-template.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };


  return (
    <div className="page sla-page">
      {error && <div className="form-message error">{error}</div>}
      {success && <div className="sla-success">{success}</div>}

      <section className="sla-summary-grid">
        <article className="sla-summary-card">
          <span className="sla-summary-label">SLA Policies</span>
          <strong>{policies.length}</strong>
          <small>Configured priority targets</small>
        </article>
        <article className="sla-summary-card sla-breached-card">
          <span className="sla-summary-label">Breached</span>
          <strong>{counts.breached}</strong>
          <small>Past response or resolution deadline</small>
        </article>
        <article className="sla-summary-card sla-risk-card">
          <span className="sla-summary-label">At risk</span>
          <strong>{counts.atRisk}</strong>
          <small>Deadline within the next 24 hours</small>
        </article>
        <article className="sla-summary-card sla-track-card">
          <span className="sla-summary-label">On track</span>
          <strong>{counts.onTrack}</strong>
          <small>Active tickets within SLA targets</small>
        </article>
      </section>

      <section className="sla-section">
        <div className="sla-section-heading">
          <div>
            <h2>SLA policy configuration</h2>
            <p>Manage response and resolution targets across ticket priorities.</p>
          </div>
          <button
            type="button"
            className="primary-button sla-add-policy"
            onClick={() => {
              const nextPriority = PRIORITIES.find(
                (item) => !policies.some((policy) => policy.priority === item)
              );

              setError("");
              setSuccess("");

              if (nextPriority) {
                resetForm();
                setPriority(nextPriority);
                setShowPolicyDrawer(true);
              } else if (policies.length > 0) {
                startEdit(policies[0]);
              }
            }}
          >
            + Add policy
          </button>
        </div>

        <div className="sla-policy-list">
          <div className="sla-table-heading">
            <h3>Configured policies</h3>
            <span>{policies.length} of 4 priorities</span>
          </div>

          {loading ? (
            <div className="sla-empty-state">Loading policies...</div>
          ) : policies.length === 0 ? (
            <div className="sla-empty-state">
              No policies configured yet. Add a policy to begin tracking SLAs.
            </div>
          ) : (
            <div className="sla-policy-grid">
              {PRIORITIES.map((item) => {
                const policy = policies.find((entry) => entry.priority === item);

                return (
                  <article className="sla-policy-card" key={item}>
                    <div className="sla-policy-card-top">
                      <span className={`sla-priority sla-priority-${item}`}>
                        {item}
                      </span>
                      {policy ? (
                        <button
                          type="button"
                          className="sla-text-button"
                          onClick={() => startEdit(policy)}
                        >
                          Edit
                        </button>
                      ) : (
                        <span className="sla-not-configured">Not configured</span>
                      )}
                    </div>
                    {policy ? (
                      <div className="sla-policy-targets">
                        <div>
                          <small>Response</small>
                          <strong>{formatDuration(policy.response_minutes)}</strong>
                        </div>
                        <div>
                          <small>Resolution</small>
                          <strong>{formatDuration(policy.resolution_minutes)}</strong>
                        </div>
                      </div>
                    ) : (
                      <p className="sla-policy-missing">No target defined</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {showPolicyDrawer && (
        <div
          className="sla-drawer-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setShowPolicyDrawer(false);
              resetForm();
            }
          }}
        >
          <aside className="sla-policy-drawer" role="dialog" aria-modal="true" aria-labelledby="sla-drawer-title">
            <div className="sla-drawer-header">
              <div>
                <h2 id="sla-drawer-title">{editingId ? "Edit SLA policy" : "Add SLA policy"}</h2>
                <p>Define response and resolution targets for this priority.</p>
              </div>
              <button
                type="button"
                className="sla-drawer-close"
                onClick={() => {
                  setShowPolicyDrawer(false);
                  resetForm();
                }}
                disabled={saving}
                aria-label="Close policy form"
              >
                ×
              </button>
            </div>
            {error && <div className="form-message error" role="alert">{error}</div>}
            <form className="sla-policy-form" onSubmit={handleSubmit}>
              <div className="sla-form-field">
                <label htmlFor="sla-priority">Priority</label>
                <select id="sla-priority" value={priority} onChange={(event) => handlePriorityChange(event.target.value)}>
                  {PRIORITIES.map((item) => (
                    <option value={item} key={item} disabled={!editingId && policies.some((policy) => policy.priority === item)}>
                      {item.charAt(0).toUpperCase() + item.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sla-form-field">
                <label htmlFor="sla-response">Response target (minutes)</label>
                <input id="sla-response" type="number" min="1" step="1" value={responseMinutes} onChange={(event) => setResponseMinutes(event.target.value)} placeholder="e.g. 60" required />
              </div>
              <div className="sla-form-field">
                <label htmlFor="sla-resolution">Resolution target (minutes)</label>
                <input id="sla-resolution" type="number" min="1" step="1" value={resolutionMinutes} onChange={(event) => setResolutionMinutes(event.target.value)} placeholder="e.g. 480" required />
              </div>
              <div className="sla-form-actions">
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? "Saving..." : editingId ? "Update policy" : "Add policy"}
                </button>
                <button type="button" className="secondary-button" onClick={() => { setShowPolicyDrawer(false); resetForm(); }} disabled={saving}>
                  Cancel
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      <section className="sla-section">
        <div className="sla-section-heading sla-monitor-heading">
          <div>
            <h2>Ticket SLA monitoring</h2>
            <p>Track active tickets against their response and resolution deadlines.</p>
          </div>
          <div className="sla-monitor-actions">
            <span className="sla-ticket-count">{filteredTickets.length} tickets</span>
            <button
              type="button"
              className="secondary-button sla-download-button"
              onClick={handleDownloadTemplate}
            >
              Download CSV Template
            </button>
          </div>
        </div>

        <div className="sla-filters">
          <input
            type="search"
            aria-label="Search tickets"
            placeholder="Search ticket, customer or agent..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCurrentPage(1);
            }}
          />
          <select
            aria-label="Filter by SLA status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">All SLA statuses</option>
            <option value="breached">Breached</option>
            <option value="at-risk">At risk</option>
            <option value="on-track">On track</option>
          </select>
          <select
            aria-label="Filter by creation date"
            value={dateRange}
            onChange={(event) => {
              setDateRange(event.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">All time</option>
            <option value="7">Last 7 days</option>
            <option value="14">Last 14 days</option>
            <option value="30">Last 30 days</option>
          </select>
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(event) => {
              setPriorityFilter(event.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">All priorities</option>
            {PRIORITIES.map((item) => (
              <option value={item} key={item}>
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="sla-empty-state">Loading ticket SLA data...</div>
        ) : filteredTickets.length === 0 ? (
          <div className="sla-empty-state">
            {tickets.length === 0
              ? "No active tickets with SLA deadlines were found."
              : "No tickets match the selected filters."}
          </div>
        ) : (
          <><div className="sla-table-wrap">
                <table className="sla-monitor-table">
                  <thead>
                    <tr>
                      <th>Ticket</th>
                      <th>Priority</th>
                      <th>Assigned agent</th>
                      <th>First response</th>
                      <th>Resolution due</th>
                      <th>SLA status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedTickets.map((ticket) => (
                      <tr key={ticket.id}>
                        <td>
                          <strong>#{ticket.id}</strong>
                          <span className="sla-ticket-subject">{ticket.subject}</span>
                          <small>{ticket.customer_name || "Unknown customer"}</small>
                        </td>
                        <td>
                          <span className={`sla-priority sla-priority-${ticket.priority}`}>
                            {ticket.priority}
                          </span>
                        </td>
                        <td>{ticket.agent_name || "Unassigned"}</td>
                        <td>
                          {ticket.first_response_at
                            ? formatDate(ticket.first_response_at)
                            : ticket.response_due_at
                              ? `Due ${formatDate(ticket.response_due_at)}`
                              : "No response target"}
                        </td>
                        <td>{formatDate(ticket.resolution_due_at)}</td>
                        <td>
                          <span className={`sla-status sla-status-${ticket.slaStatus}`}>
                            {ticket.slaStatus === "at-risk"
                              ? "At risk"
                              : ticket.slaStatus === "on-track"
                                ? "On track"
                                : "Breached"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div><div className="sla-pagination">
                  <div className="sla-pagination-size">
                    <label htmlFor="sla-page-size">Rows per page</label>
                    <select
                      id="sla-page-size"
                      value={pageSize}
                      onChange={(event) => {
                        setPageSize(Number(event.target.value));
                        setCurrentPage(1);
                      }}
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                    <span>
                      Showing {((currentPage - 1) * pageSize) + 1}–
                      {Math.min(currentPage * pageSize, filteredTickets.length)} of {filteredTickets.length} tickets
                    </span>
                  </div>
                  <div className="sla-pagination-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                      disabled={currentPage === 1}
                    >
                      Previous
                    </button>
                    <span>Page {currentPage} of {Math.max(totalPages, 1)}</span>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                      disabled={currentPage >= totalPages}
                    >
                      Next
                    </button>
                  </div>
                </div></>
        )}
        <p className="sla-monitor-note">
          At risk means a pending SLA deadline falls within 24 hours. Response
          compliance is measured using the first public agent reply; internal notes
          are excluded.
        </p>
      </section>
    </div>
  );
};

export default SlaManagement;
