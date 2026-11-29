import { useEffect, useMemo, useState } from "react";
import {
  Star, RefreshCw, Users, Layers3, ThumbsUp,
  TrendingUp, Award, BarChart3
} from "lucide-react";
import { getCustomerFeedback } from "../../services/feedbackService";
import "./CustomerPages.css";

const Stars = ({ value, size = 15 }) => (
  <span className="rf-customer-stars" aria-label={`${value} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, index) => (
      <Star
        key={index}
        size={size}
        fill={index < Math.round(Number(value) || 0) ? "currentColor" : "none"}
      />
    ))}
  </span>
);

const RatingBar = ({ value, total }) => {
  const percentage = total > 0
    ? Math.min(100, (Number(value) / total) * 100)
    : 0;

  return (
    <div className="rf-rating-bar">
      <div>
        <span>{value} star{value !== 1 ? "s" : ""}</span>
        <div className="rf-rating-track">
          <span style={{ width: `${percentage}%` }} />
        </div>
        <strong>{Number(value) || 0}</strong>
      </div>
    </div>
  );
};

const RatingRow = ({ item, type }) => {
  const name = type === "agent"
    ? item.agent_name || "Support agent"
    : item.functional_area || "General support";

  const average = Number(item.average_rating) || 0;
  const count = Number(item.review_count) || 0;
  const positive = Number(item.positive_reviews) || 0;

  return (
    <article className="rf-rating-row">
      <div className="rf-rating-identity">
        <span className="rf-rating-avatar">
          {type === "agent" ? <Users size={18} /> : <Layers3 size={18} />}
        </span>
        <div>
          <strong>{name}</strong>
          <small>{count} review{count !== 1 ? "s" : ""}</small>
        </div>
      </div>

      <div className="rf-rating-score">
        <div>
          <Star size={16} fill="currentColor" />
          <strong>{average.toFixed(1)}</strong>
          <span>/ 5</span>
        </div>
        <Stars value={average} size={12} />
      </div>

      <div className="rf-rating-positive">
        <span>{count ? Math.round((positive / count) * 100) : 0}%</span>
        <small>positive</small>
      </div>
    </article>
  );
};

const Ratings = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRatings = async () => {
    try {
      setLoading(true);
      setError("");
      const result = await getCustomerFeedback();
      setData(result);
    } catch (err) {
      console.error("Ratings loading error:", err);
      setError(err.response?.data?.message || "Unable to load ratings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRatings();
  }, []);

  const summary = data?.summary || {};
  const agents = data?.agentRatings || [];
  const areas = data?.areaRatings || [];
  const total = Number(summary.total_reviews) || 0;
  const average = Number(summary.average_rating) || 0;
  const positive = Number(summary.positive_reviews) || 0;

  const distribution = useMemo(() => {
    const counts = [5, 4, 3, 2, 1].map(rating => ({
      rating,
      count: (data?.communityFeedback || []).filter(
        review => Number(review.rating) === rating
      ).length
    }));

    return counts;
  }, [data]);

  const distributionTotal = distribution.reduce(
    (sum, item) => sum + item.count,
    0
  );

  if (loading) {
    return <div className="rf-customer-loading">Loading ratings...</div>;
  }

  return (
    <div className="rf-customer-page rf-customer-ratings">
      <header className="rf-customer-page-header">
        <div>
          <span className="rf-customer-eyebrow">SERVICE QUALITY</span>
          <h1>Support ratings</h1>
          <p>Understand how customers rate support across your organization.</p>
        </div>
        <button
          className="rf-customer-icon-button"
          onClick={loadRatings}
          title="Refresh ratings"
          aria-label="Refresh ratings"
        >
          <RefreshCw size={17} />
        </button>
      </header>

      {error && <div className="rf-customer-error">{error}</div>}

      <section className="rf-rating-overview">
        <div className="rf-rating-highlight">
          <span className="rf-rating-highlight-icon"><Award size={21} /></span>
          <div>
            <small>Organization average</small>
            <div className="rf-rating-big-score">
              {average.toFixed(1)}<span>/5</span>
            </div>
            <Stars value={average} size={17} />
            <p>Based on {total} submitted review{total !== 1 ? "s" : ""}</p>
          </div>
        </div>

        <div className="rf-rating-stat">
          <span><BarChart3 size={17} /> Total reviews</span>
          <strong>{total}</strong>
          <small>Across your organization</small>
        </div>

        <div className="rf-rating-stat">
          <span><ThumbsUp size={17} /> Positive reviews</span>
          <strong>{positive}</strong>
          <small>Ratings of 4 or 5 stars</small>
        </div>

        <div className="rf-rating-stat">
          <span><TrendingUp size={17} /> Positive rate</span>
          <strong>{total ? `${Math.round((positive / total) * 100)}%` : "—"}</strong>
          <small>Of all submitted reviews</small>
        </div>
      </section>

      <section className="rf-rating-grid">
        <div className="rf-customer-panel">
          <div className="rf-customer-panel-heading">
            <div>
              <h2>Rating distribution</h2>
              <p>Breakdown of submitted customer ratings</p>
            </div>
          </div>

          {total === 0 ? (
            <div className="rf-customer-empty compact">
              <Star size={25} />
              <h3>No ratings yet</h3>
              <p>Ratings will appear after customers review resolved tickets.</p>
            </div>
          ) : (
            <div className="rf-rating-distribution">
              {distribution.map(item => (
                <RatingBar
                  key={item.rating}
                  value={item.count}
                  total={distributionTotal}
                />
              ))}
            </div>
          )}
        </div>

        <div className="rf-customer-panel">
          <div className="rf-customer-panel-heading">
            <div>
              <h2>Agent performance</h2>
              <p>Average customer rating for each support agent</p>
            </div>
            <span className="rf-rating-section-count">{agents.length} agents</span>
          </div>

          {agents.length === 0 ? (
            <div className="rf-customer-empty compact">
              <Users size={25} />
              <h3>No agent ratings yet</h3>
              <p>Agent ratings appear when assigned tickets receive reviews.</p>
            </div>
          ) : (
            <div className="rf-rating-list">
              {agents.map(item => (
                <RatingRow key={item.agent_id} item={item} type="agent" />
              ))}
            </div>
          )}
        </div>

        <div className="rf-customer-panel rf-rating-area-panel">
          <div className="rf-customer-panel-heading">
            <div>
              <h2>Functional area ratings</h2>
              <p>Customer satisfaction across support categories</p>
            </div>
            <span className="rf-rating-section-count">{areas.length} areas</span>
          </div>

          {areas.length === 0 ? (
            <div className="rf-customer-empty compact">
              <Layers3 size={25} />
              <h3>No area ratings yet</h3>
              <p>Area ratings appear after customers review resolved tickets.</p>
            </div>
          ) : (
            <div className="rf-rating-list">
              {areas.map(item => (
                <RatingRow
                  key={item.functional_area}
                  item={item}
                  type="area"
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <p className="rf-customer-feedback-note">
        Ratings are calculated from actual submitted reviews within your organization.
        Agent and functional-area results include only reviews associated with those records.
      </p>
    </div>
  );
};

export default Ratings;
