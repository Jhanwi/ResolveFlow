import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid
} from "recharts";
import "./Agents.css";
import { useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import {
  getAgents,
  createAgent,
  updateAgentAvailability,
  getFunctionalAreas,
  createFunctionalArea,
  updateFunctionalArea,
  deleteFunctionalArea
} from "../../services/adminService";

const AVAILABILITY_COLORS = ["#299764", "#e4a13b", "#89938e"];

const Agents = () => {
  const [agents, setAgents] = useState([]);
  const [functionalAreas, setFunctionalAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [availabilityError, setAvailabilityError] = useState("");
  const [updatingAgentId, setUpdatingAgentId] = useState(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showAreasModal, setShowAreasModal] = useState(false);
  const [newAreaName, setNewAreaName] = useState("");
  const [editingAreaId, setEditingAreaId] = useState(null);
  const [editingAreaName, setEditingAreaName] = useState("");
  const [areaError, setAreaError] = useState("");
  const [areaSuccess, setAreaSuccess] = useState("");
  const [savingArea, setSavingArea] = useState(false);
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");

  const [newAgent, setNewAgent] = useState({
    name: "",
    email: "",
    password: "",
    functionalArea: "General Support"
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [functionalAreaFilter, setFunctionalAreaFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const pageSize = 10;

  useEffect(() => {
    loadAgents();
    loadFunctionalAreas();
  }, []);

  const loadFunctionalAreas = async () => {
    try {
      const data = await getFunctionalAreas();
      const areas = data.functionalAreas || [];
      setFunctionalAreas(areas);

      setNewAgent((current) => ({
        ...current,
        functionalArea:
          areas.some((area) => area.name === current.functionalArea)
            ? current.functionalArea
            : areas[0]?.name || ""
      }));
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "Unable to load functional areas"
      );
    }
  };

  const loadAgents = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAgents();
      setAgents(data.agents || []);
    } catch (error) {
      setError(error.response?.data?.message || "Unable to load agents");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateArea = async (event) => {
    event.preventDefault();

    try {
      setSavingArea(true);
      setAreaError("");
      setAreaSuccess("");

      await createFunctionalArea(newAreaName.trim());
      setNewAreaName("");
      await loadFunctionalAreas();
      setAreaSuccess("Functional area created successfully.");
    } catch (error) {
      setAreaError(
        error.response?.data?.message || "Unable to create functional area"
      );
    } finally {
      setSavingArea(false);
    }
  };

  const handleRenameArea = async (areaId) => {
    try {
      setSavingArea(true);
      setAreaError("");
      setAreaSuccess("");

      await updateFunctionalArea(areaId, editingAreaName.trim());
      setEditingAreaId(null);
      setEditingAreaName("");
      await loadFunctionalAreas();
      await loadAgents();
      setAreaSuccess("Functional area renamed successfully.");
    } catch (error) {
      setAreaError(
        error.response?.data?.message || "Unable to rename functional area"
      );
    } finally {
      setSavingArea(false);
    }
  };

  const handleDeleteArea = async (areaId) => {
    try {
      setSavingArea(true);
      setAreaError("");
      setAreaSuccess("");

      await deleteFunctionalArea(areaId);
      await loadFunctionalAreas();
      setAreaSuccess("Functional area deleted successfully.");
    } catch (error) {
      setAreaError(
        error.response?.data?.message || "Unable to delete functional area"
      );
    } finally {
      setSavingArea(false);
    }
  };

  const handleAvailabilityChange = async (agentId, availability) => {
    try {
      setUpdatingAgentId(agentId);
      setAvailabilityError("");

      const data = await updateAgentAvailability(agentId, availability);

      setAgents((currentAgents) =>
        currentAgents.map((agent) =>
          agent.id === agentId
            ? { ...agent, availability: data.agent.availability }
            : agent
        )
      );
    } catch (error) {
      setAvailabilityError(
        error.response?.data?.message ||
          "Unable to update agent availability"
      );
    } finally {
      setUpdatingAgentId(null);
    }
  };

  const handleCreateAgent = async (event) => {
    event.preventDefault();

    try {
      setCreatingAgent(true);
      setCreateError("");
      setCreateSuccess("");

      const data = await createAgent(newAgent);

      setAgents((currentAgents) =>
        [
          ...currentAgents,
          {
            ...data.agent,
            assigned_tickets: 0,
            pending_tickets: 0,
            resolved_tickets: 0,
            resolution_rate: 0
          }
        ].sort((a, b) => a.name.localeCompare(b.name))
      );

      setNewAgent({
        name: "",
        email: "",
        password: "",
        functionalArea: "General Support"
      });

      setCurrentPage(1);
      setSearchTerm("");
      setFunctionalAreaFilter("all");
      setAvailabilityFilter("all");
      setShowCreateForm(false);
      setCreateSuccess("Support agent created successfully.");
    } catch (error) {
      setCreateError(
        error.response?.data?.message || "Unable to create support agent"
      );
    } finally {
      setCreatingAgent(false);
    }
  };

  const filteredAgents = agents.filter((agent) => {
    const search = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !search ||
      agent.name?.toLowerCase().includes(search) ||
      agent.email?.toLowerCase().includes(search);

    const area = agent.functional_area || "General Support";
    const availability = agent.availability || "available";

    return (
      matchesSearch &&
      (functionalAreaFilter === "all" ||
        area === functionalAreaFilter) &&
      (availabilityFilter === "all" ||
        availability === availabilityFilter)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredAgents.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const paginatedAgents = filteredAgents.slice(
    startIndex,
    startIndex + pageSize
  );

  const firstItem = filteredAgents.length ? startIndex + 1 : 0;
  const lastItem = Math.min(startIndex + pageSize, filteredAgents.length);

  const availabilityTotals = agents.reduce(
    (result, agent) => {
      const status = agent.availability || "available";
      if (status in result) result[status] += 1;
      return result;
    },
    { available: 0, busy: 0, offline: 0 }
  );

  const availabilityChartData = [
    { name: "Available", value: availabilityTotals.available },
    { name: "Busy", value: availabilityTotals.busy },
    { name: "Offline", value: availabilityTotals.offline }
  ];

  const workloadChartData = [...agents]
    .sort(
      (a, b) =>
        Number(b.assigned_tickets || 0) -
        Number(a.assigned_tickets || 0)
    )
    .slice(0, 10)
    .map((agent) => ({
      name: agent.name,
      Assigned: Number(agent.assigned_tickets || 0),
      Pending: Number(agent.pending_tickets || 0),
      Resolved: Number(agent.resolved_tickets || 0)
    }));

  const functionalAreaChartData = functionalAreas.map((area) => ({
    name: area.name,
    agents: agents.filter(
      (agent) => agent.functional_area === area.name
    ).length
  }));

  return (
    <div className="page">
      <section className="agent-page-intro">
        <div className="agent-welcome-card">
          <div className="agent-welcome-copy">
            <span className="agent-eyebrow">TEAM WORKSPACE</span>
            <p>Keep your support team in sync. Track availability, balance workloads and help every ticket find the right person.</p>
          </div>
          <div className="agent-welcome-art" aria-hidden="true">
            <span className="agent-art-sparkle">✦</span>
            <span className="agent-art-headset">🎧</span>
            <span className="agent-art-chat">💬</span>
            <span className="agent-art-heart">💚</span>
          </div>
        </div>

        <div className="agent-header-actions">
          <button className="primary-button" onClick={() => {
            setShowCreateForm((current) => !current);
            setCreateError("");
            setCreateSuccess("");
          }}>
            {showCreateForm ? "Close Form" : "+ Create Agent"}
          </button>
          <button type="button" className="secondary-button" onClick={() => {
            setShowAreasModal(true);
            setAreaError("");
            setAreaSuccess("");
            loadFunctionalAreas();
          }}>
            Manage Functional Areas
          </button>
          <button className="secondary-button" onClick={loadAgents} disabled={loading}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </section>

      <section className="agent-stats-grid" aria-label="Agent overview">
        <article className="agent-stat-card agent-stat-total">
          <span className="agent-stat-icon">👥</span>
          <div><span className="agent-stat-label">Total agents</span><strong>{agents.length}</strong><small>Support team members</small></div>
        </article>
        <article className="agent-stat-card agent-stat-available">
          <span className="agent-stat-icon">🟢</span>
          <div><span className="agent-stat-label">Available</span><strong>{availabilityTotals.available}</strong><small>Ready for new tickets</small></div>
        </article>
        <article className="agent-stat-card agent-stat-busy">
          <span className="agent-stat-icon">⚡</span>
          <div><span className="agent-stat-label">Busy</span><strong>{availabilityTotals.busy}</strong><small>Currently handling work</small></div>
        </article>
        <article className="agent-stat-card agent-stat-offline">
          <span className="agent-stat-icon">🌙</span>
          <div><span className="agent-stat-label">Offline</span><strong>{availabilityTotals.offline}</strong><small>Currently unavailable</small></div>
        </article>
      </section>

      {showAreasModal && (
        <div className="area-modal-overlay">
          <div
            className="area-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="area-modal-title"
          >
            <div className="area-modal-header">
              <div>
                <h2 id="area-modal-title">Manage Functional Areas</h2>
                <p>Add, rename or remove support categories.</p>
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setShowAreasModal(false);
                  setEditingAreaId(null);
                  setAreaError("");
                  setAreaSuccess("");
                }}
              >
                Close
              </button>
            </div>

            {areaError && (
              <div className="form-message error">{areaError}</div>
            )}
            {areaSuccess && (
              <div className="form-message success">{areaSuccess}</div>
            )}

            <form className="area-create-form" onSubmit={handleCreateArea}>
              <input
                type="text"
                value={newAreaName}
                onChange={(event) => setNewAreaName(event.target.value)}
                placeholder="Enter new functional area"
                maxLength={100}
                required
              />
              <button
                type="submit"
                className="primary-button"
                disabled={savingArea || !newAreaName.trim()}
              >
                Add Area
              </button>
            </form>

            <div className="area-list">
              {functionalAreas.map((area) => (
                <div className="area-list-item" key={area.id}>
                  {editingAreaId === area.id ? (
                    <>
                      <input
                        type="text"
                        value={editingAreaName}
                        onChange={(event) =>
                          setEditingAreaName(event.target.value)
                        }
                        maxLength={100}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="primary-button"
                        disabled={savingArea || !editingAreaName.trim()}
                        onClick={() => handleRenameArea(area.id)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => {
                          setEditingAreaId(null);
                          setEditingAreaName("");
                        }}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <span>{area.name}</span>
                      <div className="area-item-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          disabled={savingArea}
                          onClick={() => {
                            setEditingAreaId(area.id);
                            setEditingAreaName(area.name);
                            setAreaError("");
                            setAreaSuccess("");
                          }}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          className="secondary-button area-delete-button"
                          disabled={savingArea}
                          onClick={() => handleDeleteArea(area.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}

              {!functionalAreas.length && (
                <p className="area-empty">No functional areas available.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {createSuccess && (
        <div className="form-message success">{createSuccess}</div>
      )}

      {showCreateForm && (
        <form className="agent-create-form" onSubmit={handleCreateAgent}>
          <h2>Create Support Agent</h2>

          {createError && (
            <div className="form-message error">{createError}</div>
          )}

          <div className="agent-form-grid">
            <label>
              Agent Name
              <input
                type="text"
                value={newAgent.name}
                onChange={(event) =>
                  setNewAgent({ ...newAgent, name: event.target.value })
                }
                placeholder="Enter agent name"
                maxLength={100}
                required
              />
            </label>

            <label>
              Email Address
              <input
                type="email"
                value={newAgent.email}
                onChange={(event) =>
                  setNewAgent({ ...newAgent, email: event.target.value })
                }
                placeholder="agent@example.com"
                maxLength={150}
                required
              />
            </label>

            <label>
              Temporary Password
              <input
                type="password"
                value={newAgent.password}
                onChange={(event) =>
                  setNewAgent({ ...newAgent, password: event.target.value })
                }
                placeholder="Minimum 6 characters"
                minLength={6}
                required
              />
            </label>

            <label>
              Functional Area
              <select
                value={newAgent.functionalArea}
                onChange={(event) =>
                  setNewAgent({
                    ...newAgent,
                    functionalArea: event.target.value
                  })
                }
                required
              >
                {functionalAreas.map((area) => (
                  <option key={area.id} value={area.name}>
                    {area.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="submit"
            className="primary-button"
            disabled={creatingAgent}
          >
            {creatingAgent ? "Creating..." : "Create Agent"}
          </button>
        </form>
      )}

      {error && <div className="form-message error">{error}</div>}
      {availabilityError && (
        <div className="form-message error">{availabilityError}</div>
      )}

      {loading ? (
        <div className="loading-state">Loading agents...</div>
      ) : !error ? (
        <>
          <section className="agent-analytics-section">
            <div className="agent-analytics-grid">
              <div className="agent-chart-card">
                <div className="agent-chart-heading">
                  <h3>Availability</h3>
                  <p>Current agent status distribution</p>
                </div>

                {agents.length ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie
                        data={availabilityChartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={58}
                        outerRadius={88}
                        paddingAngle={3}
                      >
                        {availabilityChartData.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={AVAILABILITY_COLORS[index]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend verticalAlign="bottom" />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="agent-chart-empty">No agent data yet</div>
                )}
              </div>

              <div className="agent-chart-card agent-workload-chart">
                <div className="agent-chart-heading">
                  <h3>Ticket Workload</h3>
                  <p>Top 10 agents by assigned tickets</p>
                </div>

                {workloadChartData.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                      data={workloadChartData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Bar
                        dataKey="Assigned"
                        fill="#547cba"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="Pending"
                        fill="#e4a13b"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="Resolved"
                        fill="#299764"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="agent-chart-empty">No workload data yet</div>
                )}
              </div>

            </div>
          </section>

          <section className="agent-directory">
            <div className="agent-directory-heading">
              <div>
                <h2>Agent Directory</h2>
                <p>Search, filter and manage your support agents.</p>
              </div>
              <span className="agent-directory-count">
                {filteredAgents.length} agents
              </span>
            </div>

            <div className="agent-directory-toolbar">
              <div className="agent-search-box">
                <Search size={17} />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by name or email"
                  aria-label="Search agents by name or email"
                />
              </div>

              <select
                value={functionalAreaFilter}
                onChange={(event) => {
                  setFunctionalAreaFilter(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by functional area"
              >
                <option value="all">All Functional Areas</option>
                {functionalAreas.map((area) => (
                  <option key={area.id} value={area.name}>
                    {area.name}
                  </option>
                ))}
              </select>

              <select
                value={availabilityFilter}
                onChange={(event) => {
                  setAvailabilityFilter(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by availability"
              >
                <option value="all">All Availability</option>
                <option value="available">Available</option>
                <option value="busy">Busy</option>
                <option value="offline">Offline</option>
              </select>
            </div>

            {paginatedAgents.length ? (
              <div className="agent-table-wrap">
                <table className="agent-table">
                  <thead>
                    <tr>
                      <th>Agent</th>
                      <th>Email</th>
                      <th>Functional Area</th>
                      <th>Availability</th>
                      <th>Assigned</th>
                      <th>Pending</th>
                      <th>Resolved</th>
                      <th>Resolution Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedAgents.map((agent) => {
                      const availability = agent.availability || "available";
                      const rate = Number(agent.resolution_rate || 0);

                      return (
                        <tr key={agent.id}>
                          <td className="agent-table-name">
                            <div className="agent-identity">
                              <span className="agent-avatar" aria-hidden="true">
                                {agent.name?.trim()?.charAt(0)?.toUpperCase() || "A"}
                              </span>
                              <span>{agent.name}</span>
                            </div>
                          </td>
                          <td>{agent.email}</td>
                          <td>
                            {agent.functional_area || "General Support"}
                          </td>
                          <td>
                            <div className="agent-table-availability">
                              <span
                                className={`agent-availability-badge ${availability}`}
                              >
                                {availability}
                              </span>
                              <select
                                className="agent-availability-select"
                                value={availability}
                                disabled={updatingAgentId !== null}
                                onChange={(event) =>
                                  handleAvailabilityChange(
                                    agent.id,
                                    event.target.value
                                  )
                                }
                                aria-label={`Set availability for ${agent.name}`}
                              >
                                <option value="available">Available</option>
                                <option value="busy">Busy</option>
                                <option value="offline">Offline</option>
                              </select>
                            </div>
                          </td>
                          <td>{Number(agent.assigned_tickets || 0)}</td>
                          <td>{Number(agent.pending_tickets || 0)}</td>
                          <td>{Number(agent.resolved_tickets || 0)}</td>
                          <td>
                            <div className="agent-table-rate">
                              <span>{rate}%</span>
                              <div className="agent-progress-track">
                                <div
                                  className="agent-progress-fill"
                                  style={{
                                    width: `${Math.min(100, Math.max(0, rate))}%`
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state agent-directory-empty">
                <h3>No agents match your filters</h3>
                <p>Try changing your search or filter selections.</p>
              </div>
            )}

            <div className="agent-pagination">
              <span>
                Showing {firstItem}–{lastItem} of {filteredAgents.length}
              </span>

              <div className="agent-pagination-controls">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setCurrentPage((page) => Math.max(1, page - 1))
                  }
                  disabled={safeCurrentPage === 1}
                >
                  Previous
                </button>

                <span>
                  Page {safeCurrentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setCurrentPage((page) => Math.min(totalPages, page + 1))
                  }
                  disabled={safeCurrentPage >= totalPages}
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
};

export default Agents;
