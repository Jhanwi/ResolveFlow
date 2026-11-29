import { createContext, useContext, useState } from "react";
import {
  login as loginUser,
  register as registerUser,
  registerOrganization as registerOrganizationUser,
  logout as logoutUser,
  getUser
} from "../services/authService";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(getUser());

  const login = async (data) => {
    const result = await loginUser(data);
    setUser(result.user);
    return result;
  };

  const register = async (data) => {
    const result = await registerUser(data);
    setUser(result.user);
    return result;
  };

  const registerOrganization = async (data) => {
    const result = await registerOrganizationUser(data);
    setUser(result.user);
    return result;
  };

  const updateUser = (updatedUser) => {
    const nextUser = { ...user, ...updatedUser };
    localStorage.setItem("user", JSON.stringify(nextUser));
    setUser(nextUser);
  };

  const logout = () => {
    logoutUser();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        registerOrganization,
        updateUser,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
