import { API_BASE_URL } from "./api";
import axios from "axios";

const API_URL = `${API_BASE_URL}/api/auth`;

const register = async (userData) => {
  const response = await axios.post(`${API_URL}/register`, userData);

  if (response.data.token) {
    localStorage.setItem("token", response.data.token);
    localStorage.setItem("user", JSON.stringify(response.data.user));
  }

  return response.data;
};

const registerOrganization = async (userData) => {
  const response = await axios.post(
    `${API_URL}/register-organization`,
    userData
  );

  if (response.data.token) {
    localStorage.setItem("token", response.data.token);
    localStorage.setItem("user", JSON.stringify(response.data.user));
  }

  return response.data;
};

const login = async (userData) => {
  const response = await axios.post(`${API_URL}/login`, userData);

  if (response.data.token) {
    localStorage.setItem("token", response.data.token);
    localStorage.setItem("user", JSON.stringify(response.data.user));
  }

  return response.data;
};

const logout = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};

const getToken = () => {
  return localStorage.getItem("token");
};

const getUser = () => {
  const user = localStorage.getItem("user");

  return user ? JSON.parse(user) : null;
};

export {
  register,
  registerOrganization,
  login,
  logout,
  getToken,
  getUser
};