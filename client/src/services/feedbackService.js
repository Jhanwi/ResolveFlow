import { API_BASE_URL } from "./api";
import axios from "axios";
import { getToken } from "./authService";

const API_URL = `${API_BASE_URL}/api/customer`;

export const getCustomerFeedback = async () => {
  const response = await axios.get(`${API_URL}/feedback`, {
    headers: {
      Authorization: `Bearer ${getToken()}`
    }
  });

  return response.data;
};
