import { useEffect, useMemo, useState } from "react";
import {
  Users,
  MessageSquare,
  Star,
  ThumbsUp,
  AlertTriangle,
  Search,
  RefreshCw,
  UserRound,
  Ticket,
  CalendarDays
} from "lucide-react";
import {
  getAgentTickets,
  getAgentFeedback
} from "../../services/agentService";
import "./Customers.css";

const formatDate = (value) => {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
};

const initials = (name) =>
  (name || "Customer")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

const Customers = () => {
  const [tickets, setTickets] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [summary, setSummary] = useState({});
  const [customerSearch, setCustomerSearch] = useState("");
  const [feedbackSearch, setFeedbackSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [ticketResult, feedbackResult] = await Promise.all([
        getAgentTickets(),
        getAgentFeedback()
      ]);

      setTickets(ticketResult?.tickets || []);
      setFeedback(feedbackResult?.feedback || []);
      setSummary(feedbackResult?.summary || {});
    } catch (err) {
      console.error("Unable to load agent customers and feedback:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load customer and feedback information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const customers = useMemo(() => {
    const customerMap = new Map();

    tickets.forEach((ticket) => {
      const email = ticket.customer_email || "";
      const key = email.toLowerCase() || ticket.customer_name || "unknown";

      if (!customerMap.has(key)) {
        customerMap.set(key, {
          name: ticket.customer_name || "Unknown customer",
          email: email || "Email unavailable",
          total: 0,
          active: 0,
          resolved: 0
        });
      }

      const customer = customerMap.get(key);
      customer.total += 1;

      if (["resolved", "closed"].includes(
        (ticket.status || "").toLowerCase()
      )) {
        customer.resolved += 1;
      } else {
        customer.active += 1;
      }
    });

    return Array.from(customerMap.values());
  }, [tickets]);

  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();

    return customers.filter((customer) =>
      `${customer.name} ${customer.email}`.toLowerCase().includes(query)
    );
  }, [customers, customerSearch]);

  const filteredFeedback = useMemo(() => {
    const query = feedbackSearch.trim().toLowerCase();

    return feedback.filter((item) => {
      const matchesSearch = [
        item.customer_name,
        item.customer_email,
        item.ticket_subject,
        item.ticket_id,
        item.agent_name,
        item.comment
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);

      const rating = Number(item.rating);
      const matchesRating =
        ratingFilter === "all" ||
        (ratingFilter === "positive" && rating >= 4) ||
        (ratingFilter === "neutral" && rating === 3) ||
        (ratingFilter === "low" && rating <= 2) ||
        ratingFilter === String(rating);

      return matchesSearch && matchesRating;
    });
  }, [feedback, feedbackSearch, ratingFilter]);

  const averageRating = Number(summary.average_rating || 0);
  const totalReviews = Number(summary.total_reviews || feedback.length);
  const positiveReviews = Number(
    summary.positive_reviews ??
    feedback.filter((item) => Number(item.rating) >= 4).length
  );
  const lowReviews = Number(
    summary.low_reviews ??
    feedback.filter((item) => Number(item.rating) <= 2).length
  );

  return (
    <div className="rf-agent-customers">
      <div className="rf-ac-heading">
        <div>
          <h1>Customers & Feedback</h1>
          <p>
            View customers from your assigned tickets and feedback
            across your organization.
          </p>
        </div>

        <button
          type="button"
          className="rf-ac-refresh"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? "rf-ac-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && <div className="rf-ac-error">{error}</div>}

      <section className="rf-ac-stats">
        <div className="rf-ac-stat">
          <div className="rf-ac-stat-icon customers">
            <Users size={21} />
          </div>
          <div>
            <strong>{loading ? "—" : customers.length}</strong>
            <span>Your Customers</span>
          </div>
        </div>

        <div className="rf-ac-stat">
          <div className="rf-ac-stat-icon reviews">
            <MessageSquare size={21} />
          </div>
          <div>
            <strong>{loading ? "—" : totalReviews}</strong>
            <span>Organization Reviews</span>
          </div>
        </div>

        <div className="rf-ac-stat">
          <div className="rf-ac-stat-icon rating">
            <Star size={21} />
          </div>
          <div>
            <strong>{loading ? "—" : `${averageRating.toFixed(1)} / 5`}</strong>
            <span>Average Rating</span>
          </div>
        </div>

        <div className="rf-ac-stat">
          <div className="rf-ac-stat-icon positive">
            <ThumbsUp size={21} />
          </div>
          <div>
            <strong>{loading ? "—" : positiveReviews}</strong>
            <span>Positive Reviews (4–5)</span>
          </div>
        </div>

        <div className="rf-ac-stat">
          <div className="rf-ac-stat-icon attention">
            <AlertTriangle size={21} />
          </div>
          <div>
            <strong>{loading ? "—" : lowReviews}</strong>
            <span>Needs Attention (1–2)</span>
          </div>
        </div>
      </section>

      <section className="rf-ac-section">
        <div className="rf-ac-section-heading">
          <div>
            <h2><Users size={19} /> My Customers</h2>
            <p>Customers connected to tickets assigned to you</p>
          </div>
          <span className="rf-ac-count">{filteredCustomers.length} customers</span>
        </div>

        <div className="rf-ac-toolbar">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search by customer name or email..."
            value={customerSearch}
            onChange={(event) => setCustomerSearch(event.target.value)}
            disabled={loading}
          />
        </div>

        {loading ? (
          <div className="rf-ac-empty">Loading customers...</div>
        ) : filteredCustomers.length === 0 ? (
          <div className="rf-ac-empty">
            <UserRound size={27} />
            <strong>No customers found</strong>
            <span>Customers from your assigned tickets will appear here.</span>
          </div>
        ) : (
          <div className="rf-ac-customer-grid">
            {filteredCustomers.map((customer) => (
              <article
                className="rf-ac-customer-card"
                key={customer.email}
              >
                <div className="rf-ac-customer-top">
                  <div className="rf-ac-avatar">{initials(customer.name)}</div>
                  <div className="rf-ac-customer-identity">
                    <strong>{customer.name}</strong>
                    <span>{customer.email}</span>
                  </div>
                </div>

                <div className="rf-ac-customer-metrics">
                  <div>
                    <strong>{customer.total}</strong>
                    <span>Total tickets</span>
                  </div>
                  <div>
                    <strong>{customer.active}</strong>
                    <span>Active</span>
                  </div>
                  <div>
                    <strong>{customer.resolved}</strong>
                    <span>Resolved</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rf-ac-section rf-ac-feedback-section">
        <div className="rf-ac-section-heading">
          <div>
            <h2><MessageSquare size={19} /> Organization Feedback</h2>
            <p>
              Reviews submitted by customers for tickets handled by all
              agents in your organization
            </p>
          </div>
          <span className="rf-ac-count">{filteredFeedback.length} reviews</span>
        </div>

        <div className="rf-ac-feedback-toolbar">
          <div className="rf-ac-toolbar">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search customer, ticket, agent or comment..."
              value={feedbackSearch}
              onChange={(event) => setFeedbackSearch(event.target.value)}
              disabled={loading}
            />
          </div>

          <select
            value={ratingFilter}
            onChange={(event) => setRatingFilter(event.target.value)}
            disabled={loading}
            aria-label="Filter feedback by rating"
          >
            <option value="all">All ratings</option>
            <option value="positive">Positive (4–5 stars)</option>
            <option value="3">3 stars</option>
            <option value="low">Needs attention (1–2)</option>
            <option value="5">5 stars</option>
            <option value="4">4 stars</option>
            <option value="2">2 stars</option>
            <option value="1">1 star</option>
          </select>
        </div>

        {loading ? (
          <div className="rf-ac-empty">Loading organization feedback...</div>
        ) : filteredFeedback.length === 0 ? (
          <div className="rf-ac-empty">
            <MessageSquare size={27} />
            <strong>No feedback found</strong>
            <span>
              Customer reviews will appear here when submitted.
            </span>
          </div>
        ) : (
          <div className="rf-ac-feedback-list">
            {filteredFeedback.map((item) => {
              const rating = Math.max(0, Math.min(5, Number(item.rating) || 0));

              return (
                <article className="rf-ac-feedback-card" key={item.id}>
                  <div className="rf-ac-feedback-main">
                    <div className="rf-ac-feedback-customer">
                      <div className="rf-ac-avatar">
                        {initials(item.customer_name)}
                      </div>
                      <div>
                        <strong>{item.customer_name || "Customer"}</strong>
                        <span>{item.customer_email || "Email unavailable"}</span>
                      </div>
                    </div>

                    <div className="rf-ac-rating">
                      <div className="rf-ac-stars" aria-label={`${rating} out of 5 stars`}>
                        {"★".repeat(rating)}
                        <span>{"★".repeat(5 - rating)}</span>
                      </div>
                      <strong>{rating}/5</strong>
                    </div>
                  </div>

                  <div className="rf-ac-review-comment">
                    {item.comment?.trim()
                      ? `“${item.comment.trim()}”`
                      : "No written comment was provided."}
                  </div>

                  <div className="rf-ac-review-details">
                    <div>
                      <Ticket size={14} />
                      <span>
                        #{item.ticket_id} · {item.ticket_subject || "Ticket"}
                      </span>
                    </div>
                    <div>
                      <UserRound size={14} />
                      <span>Handled by {item.agent_name || "Unassigned"}</span>
                    </div>
                    <div>
                      <CalendarDays size={14} />
                      <span>{formatDate(item.created_at)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default Customers;
