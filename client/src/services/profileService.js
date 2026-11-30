import { API_BASE_URL } from "./api";
import axios from "axios";
import { getToken } from "./authService";

const API_URL = `${API_BASE_URL}/api/profile`;

const getHeaders = () => ({
  Authorization: `Bearer ${getToken()}`
});

const getProfile = async () => {
  const response = await axios.get(API_URL, {
    headers: getHeaders()
  });

  return response.data;
};

const updateProfile = async (data) => {
  const response = await axios.patch(API_URL, data, {
    headers: getHeaders()
  });

  return response.data;
};

const uploadAvatar = async (file) => {
  const formData = new FormData();
  formData.append("avatar", file);

  const response = await axios.post(`${API_URL}/avatar`, formData, {
    headers: getHeaders()
  });

  return response.data;
};

const changePassword = async (data) => {
  const response = await axios.patch(`${API_URL}/password`, data, {
    headers: getHeaders()
  });

  return response.data;
};

export { getProfile, updateProfile, uploadAvatar, changePassword };
