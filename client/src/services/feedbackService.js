import axios from "axios";
import { getToken } from "./authService";

const API_URL = "http://localhost:5000/api/customer";

export const getCustomerFeedback = async () => {
  const response = await axios.get(`${API_URL}/feedback`, {
    headers: {
      Authorization: `Bearer ${getToken()}`
    }
  });

  return response.data;
};
