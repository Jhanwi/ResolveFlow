import { API_BASE_URL } from "./api";
import axios from "axios";
import { getToken } from "./authService";

const API_URL = `${API_BASE_URL}/api/admin`;

const getHeaders = () => {
  return {
    Authorization: `Bearer ${getToken()}`
  };
};

const getQaEvaluations = async () => {
  const response = await axios.get(
    `${API_URL}/qa`,
    { headers: getHeaders() }
  );

  return response.data;
};

const createQaEvaluation = async (evaluationData) => {
  const response = await axios.post(
    `${API_URL}/qa`,
    evaluationData,
    { headers: getHeaders() }
  );

  return response.data;
};

const getDashboard = async () => {
  const response = await axios.get(
    `${API_URL}/dashboard`,
    {
      headers: getHeaders()
    }
  );

  return response.data;
};

const getAllTickets = async (filters = {}) => {
  const params = new URLSearchParams();

  if (filters.search) {
    params.append(
      "search",
      filters.search
    );
  }

  if (filters.status) {
    params.append(
      "status",
      filters.status
    );
  }

  if (filters.priority) {
    params.append(
      "priority",
      filters.priority
    );
  }

  if (filters.agentId) {
    params.append(
      "agentId",
      filters.agentId
    );
  }

  if (filters.queueFilter) {
    params.append("queueFilter", filters.queueFilter);
  }

  const response = await axios.get(
    `${API_URL}/tickets?${params.toString()}`,
    {
      headers: getHeaders()
    }
  );

  return response.data;
};

const getAgents = async () => {
  const response = await axios.get(
    `${API_URL}/agents`,
    {
      headers: getHeaders()
    }
  );

  return response.data;
};

const createAgent = async (agentData) => {
  const response = await axios.post(
    `${API_URL}/agents`,
    agentData,
    { headers: getHeaders() }
  );

  return response.data;
};

const updateAgentAvailability = async (agentId, availability) => {
  const response = await axios.patch(
    `${API_URL}/agents/${agentId}/availability`,
    { availability },
    { headers: getHeaders() }
  );

  return response.data;
};


const getFunctionalAreas = async () => {
  const response = await axios.get(
    `${API_URL}/functional-areas`,
    { headers: getHeaders() }
  );

  return response.data;
};

const createFunctionalArea = async (name) => {
  const response = await axios.post(
    `${API_URL}/functional-areas`,
    { name },
    { headers: getHeaders() }
  );

  return response.data;
};

const updateFunctionalArea = async (id, name) => {
  const response = await axios.patch(
    `${API_URL}/functional-areas/${id}`,
    { name },
    { headers: getHeaders() }
  );

  return response.data;
};

const deleteFunctionalArea = async (id) => {
  const response = await axios.delete(
    `${API_URL}/functional-areas/${id}`,
    { headers: getHeaders() }
  );

  return response.data;
};

const getCustomers = async () => {
  const response = await axios.get(
    `${API_URL}/customers`,
    {
      headers: getHeaders()
    }
  );

  return response.data;
};

const assignTicket = async (
  ticketId,
  agentId
) => {
  const response = await axios.patch(
    `${API_URL}/tickets/${ticketId}/assign`,
    {
      agentId
    },
    {
      headers: getHeaders()
    }
  );

  return response.data;
};

const getSlaBreaches = async () => {
  const response = await axios.get(
    `${API_URL}/sla/breaches`,
    {
      headers: getHeaders()
    }
  );

  return response.data;
};

const getSlaPolicies = async () => {
  const response = await axios.get(
    `${API_URL}/sla`,
    {
      headers: getHeaders()
    }
  );

  return response.data;
};

const createSlaPolicy = async (
  policyData
) => {
  const response = await axios.post(
    `${API_URL}/sla`,
    policyData,
    {
      headers: getHeaders()
    }
  );

  return response.data;
};

const importSlaTickets = async (csvText) => {
  const response = await axios.post(
    `${API_URL}/sla/import`,
    { csvText },
    { headers: getHeaders() }
  );

  return response.data;
};

const updateSlaPolicy = async (
  id,
  policyData
) => {
  const response = await axios.patch(
    `${API_URL}/sla/${id}`,
    policyData,
    {
      headers: getHeaders()
    }
  );

  return response.data;
};

export {
  getDashboard,
  getQaEvaluations,
  createQaEvaluation,
  getAllTickets,
  getAgents,
  createAgent,
  updateAgentAvailability,
  getFunctionalAreas,
  createFunctionalArea,
  updateFunctionalArea,
  deleteFunctionalArea,
  getCustomers,
  assignTicket,
  getSlaBreaches,
  getSlaPolicies,
  createSlaPolicy,
  updateSlaPolicy,
  importSlaTickets
};