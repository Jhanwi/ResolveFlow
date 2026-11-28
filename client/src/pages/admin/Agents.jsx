import "./Agents.css";
import { useEffect, useState } from "react";
import {
  Users,
  Ticket,
  CheckCircle2,
  Clock3,
  TrendingUp,
  RefreshCw
} from "lucide-react";
import { getAgents } from "../../services/adminService";

const Agents = () => {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadAgents();
  }, []);

  const loadAgents = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAgents();
      setAgents(data.agents || []);
    } catch (error) {
      setError(
        error.response?.data?.message || "Unable to load agents"
      );
    } finally {
      setLoading(false);
    }
  };

  const totals = agents.reduce(
    (result, agent) => ({
      assigned: result.assigned + Number(agent.assigned_tickets || 0),
      resolved: result.resolved + Number(agent.resolved_tickets || 0),
      pending: result.pending + Number(agent.pending_tickets || 0)
    }),
    { assigned: 0, resolved: 0, pending: 0 }
  );

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Support Agents</h1>
          <p>Monitor workload and ticket resolution across your team.</p>
        </div>

        <button className="secondary-button" onClick={loadAgents}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && <div className="form-message error">{error}</div>}

      {!loading && !error && (
        <div className="admin-card-grid">
          <div className="admin-info-card">
            <div className="admin-card-header">
              <div>
                <p>Total Agents</p>
                <h3>{agents.length}</h3>
              </div>
              <Users size={22} />
            </div>
          </div>

          <div className="admin-info-card">
            <div className="admin-card-header">
              <div>
                <p>Assigned Tickets</p>
                <h3>{totals.assigned}</h3>
              </div>
              <Ticket size={22} />
            </div>
          </div>

          <div className="admin-info-card">
            <div className="admin-card-header">
              <div>
                <p>Pending Tickets</p>
                <h3>{totals.pending}</h3>
              </div>
              <Clock3 size={22} />
            </div>
          </div>

          <div className="admin-info-card">
            <div className="admin-card-header">
              <div>
                <p>Resolved Tickets</p>
                <h3>{totals.resolved}</h3>
              </div>
              <CheckCircle2 size={22} />
            </div>
          </div>
        </div>
      )}

      <div className="page-header">
        <div>
          <h2>Agent Workload</h2>
          <p>Individual assignment and resolution performance.</p>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">Loading agents...</div>
      ) : agents.length === 0 ? (
        <div className="empty-state">
          <h3>No agents found</h3>
          <p>Support agents will appear here when they are available.</p>
        </div>
      ) : (
        <div className="admin-card-grid">
          {agents.map((agent) => {
            const assigned = Number(agent.assigned_tickets || 0);
            const resolved = Number(agent.resolved_tickets || 0);
            const pending = Number(agent.pending_tickets || 0);
            const rate = Number(agent.resolution_rate || 0);

            return (
              <div className="admin-info-card" key={agent.id}>
                <div className="admin-card-header">
                  <div>
                    <h3>{agent.name}</h3>
                    <p>{agent.email}</p>
                  </div>
                  <span className="role-label">Agent</span>
                </div>

                <div className="admin-card-stats">
                  <div>
                    <span>Assigned</span>
                    <strong>{assigned}</strong>
                  </div>
                  <div>
                    <span>Pending</span>
                    <strong>{pending}</strong>
                  </div>
                  <div>
                    <span>Resolved</span>
                    <strong>{resolved}</strong>
                  </div>
                </div>

                <div className="agent-performance">
                  <div className="agent-performance-label">
                    <span>
                      <TrendingUp size={15} />
                      Resolution rate
                    </span>
                    <strong>{rate}%</strong>
                  </div>
                  <div className="agent-progress-track">
                    <div
                      className="agent-progress-fill"
                      style={{ width: `${Math.min(100, Math.max(0, rate))}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Agents;
