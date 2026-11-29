import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  MessageSquare, Star, Search, Filter, ArrowUpRight,
  RefreshCw, ThumbsUp, MessageCircle
} from "lucide-react";
import { getCustomerFeedback } from "../../services/feedbackService";
import "./CustomerPages.css";

const dateLabel = value => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
};

const Stars = ({ value }) => (
  <span className="rf-customer-stars" aria-label={`${value} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, index) => (
      <Star
        key={index}
        size={14}
        fill={index < Number(value) ? "currentColor" : "none"}
      />
    ))}
  </span>
);

const Feedback = () => {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("community");
  const [agent, setAgent] = useState("all");
  const [area, setArea] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFeedback = async () => {
    try {
      setLoading(true);
      setError("");
      const result = await getCustomerFeedback();
      setData(result);
    } catch (err) {
      console.error("Feedback loading error:", err);
      setError(err.response?.data?.message || "Unable to load feedback.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeedback();
  }, []);

  const myReviews = data?.myReviews || [];
  const community = data?.communityFeedback || [];
  const agents = data?.agentRatings || [];
  const areas = data?.areaRatings || [];

  const filteredReviews = useMemo(() => {
    const rows = tab === "mine" ? myReviews : community;

    return rows.filter(review => {
      const agentMatch =
        agent === "all" ||
        (review.agent_name || "Unassigned") === agent;

      const areaMatch =
        area === "all" ||
        (review.functional_area || "General") === area;

      const searchable = [
        review.comment,
        review.agent_name,
        review.functional_area,
        review.ticket_subject
      ].join(" ").toLowerCase();

      return agentMatch && areaMatch && searchable.includes(search.toLowerCase());
    });
  }, [tab, myReviews, community, agent, area, search]);

  const summary = data?.summary || {};

  if (loading) {
    return <div className="rf-customer-loading">Loading feedback...</div>;
  }

  return (
    <div className="rf-customer-page">
      <header className="rf-customer-page-header">
        <div>
          <span className="rf-customer-eyebrow">CUSTOMER VOICE</span>
          <h1>Feedback & reviews</h1>
          <p>See how support experiences are being rated across your organization.</p>
        </div>
        <button className="rf-customer-icon-button" onClick={loadFeedback} title="Refresh feedback">
          <RefreshCw size={17} />
        </button>
      </header>

      {error && <div className="rf-customer-error">{error}</div>}

      <section className="rf-customer-feedback-summary">
        <div className="rf-customer-summary-card">
          <span><MessageSquare size={17} /> Organization reviews</span>
          <strong>{Number(summary.total_reviews) || 0}</strong>
          <small>Submitted by customers</small>
        </div>
        <div className="rf-customer-summary-card">
          <span><Star size={17} /> Average rating</span>
          <strong>{Number(summary.average_rating || 0).toFixed(1)}<small>/5</small></strong>
          <small>Based on submitted reviews</small>
        </div>
        <div className="rf-customer-summary-card">
          <span><ThumbsUp size={17} /> Positive reviews</span>
          <strong>{Number(summary.positive_reviews) || 0}</strong>
          <small>Ratings of 4 stars or higher</small>
        </div>
        <div className="rf-customer-summary-card">
          <span><MessageCircle size={17} /> Your reviews</span>
          <strong>{myReviews.length}</strong>
          <small>Your submitted feedback</small>
        </div>
      </section>

      <section className="rf-customer-panel">
        <div className="rf-customer-panel-heading">
          <div>
            <h2>Customer experiences</h2>
            <p>Explore submitted feedback. Customer identities are kept private.</p>
          </div>
        </div>

        <div className="rf-customer-feedback-tabs">
          <button
            className={tab === "community" ? "active" : ""}
            onClick={() => setTab("community")}
          >
            Community feedback <span>{community.length}</span>
          </button>
          <button
            className={tab === "mine" ? "active" : ""}
            onClick={() => setTab("mine")}
          >
            My feedback <span>{myReviews.length}</span>
          </button>
        </div>

        <div className="rf-customer-filters">
          <label className="rf-customer-search">
            <Search size={16} />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search comments or support areas"
            />
          </label>
          <label>
            <Filter size={15} />
            <select value={agent} onChange={event => setAgent(event.target.value)}>
              <option value="all">All agents</option>
              {agents.map(item => (
                <option key={item.agent_id} value={item.agent_name}>
                  {item.agent_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <select value={area} onChange={event => setArea(event.target.value)}>
              <option value="all">All functional areas</option>
              {areas.map(item => (
                <option key={item.functional_area} value={item.functional_area}>
                  {item.functional_area}
                </option>
              ))}
            </select>
          </label>
        </div>

        {filteredReviews.length === 0 ? (
          <div className="rf-customer-empty">
            <MessageSquare size={27} />
            <h3>No feedback found</h3>
            <p>
              {tab === "mine"
                ? "Your submitted reviews will appear here."
                : "There are no reviews matching these filters yet."}
            </p>
            {(agent !== "all" || area !== "all" || search) && (
              <button
                onClick={() => {
                  setAgent("all");
                  setArea("all");
                  setSearch("");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="rf-customer-review-list">
            {filteredReviews.map(review => (
              <article className="rf-customer-review" key={review.id}>
                <div className="rf-customer-review-top">
                  <div className="rf-customer-review-avatar">
                    {(review.agent_name || "S").charAt(0).toUpperCase()}
                  </div>
                  <div className="rf-customer-review-person">
                    <strong>{review.agent_name || "Support team"}</strong>
                    <span>{review.functional_area || "General support"}</span>
                  </div>
                  <div className="rf-customer-review-rating">
                    <Stars value={review.rating} />
                    <span>{review.rating}/5</span>
                  </div>
                </div>
                <p className="rf-customer-review-comment">
                  {review.comment || "A rating was submitted without a written comment."}
                </p>
                <div className="rf-customer-review-footer">
                  <span>{dateLabel(review.created_at)}</span>
                  {tab === "mine" && review.ticket_id && (
                    <Link to={`/tickets/${review.ticket_id}`}>
                      {review.ticket_subject || `Ticket #${review.ticket_id}`}
                      <ArrowUpRight size={14} />
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="rf-customer-feedback-note">
        Feedback is displayed without customer names or contact details. Ratings reflect reviews actually submitted.
      </p>
    </div>
  );
};

export default Feedback;
