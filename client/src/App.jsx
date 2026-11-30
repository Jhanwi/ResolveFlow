import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation
} from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";

import Navbar from "./components/Navbar";
import AdminLayout from "./components/AdminLayout";
import AgentLayout from "./components/AgentLayout";
import CustomerLayout from "./components/CustomerLayout";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import OrganizationRegister from "./pages/auth/OrganizationRegister";

import CustomerDashboard from "./pages/customer/Dashboard";
import MyTickets from "./pages/customer/MyTickets";
import CustomerTicketDetails from "./pages/customer/TicketDetails";
import CustomerFeedback from "./pages/customer/Feedback";
import CustomerRatings from "./pages/customer/Ratings";
import CustomerHelpSupport from "./pages/customer/HelpSupport";

import AgentDashboard from "./pages/agent/Dashboard";
import AssignedTickets from "./pages/agent/AssignedTickets";
import AgentTicketDetails from "./pages/agent/TicketDetails";
import AgentCustomers from "./pages/agent/Customers";

import AdminDashboard from "./pages/admin/Dashboard";
import AdminTickets from "./pages/admin/Tickets";
import AdminAgents from "./pages/admin/Agents";
import AdminCustomers from "./pages/admin/Customers";
import SlaManagement from "./pages/admin/SlaManagement";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";

const ProtectedRoute = ({
  children,
  roles
}) => {
  const { user } = useAuth();

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  if (!roles.includes(user.role)) {
    if (user.role === "customer") {
      return (
        <Navigate
          to="/dashboard"
          replace
        />
      );
    }

    if (user.role === "agent") {
      return (
        <Navigate
          to="/agent/dashboard"
          replace
        />
      );
    }

    if (user.role === "admin") {
      return (
        <Navigate
          to="/admin/dashboard"
          replace
        />
      );
    }
  }

  if (user.role === "admin") {
    return <AdminLayout>{children}</AdminLayout>;
  }

  if (user.role === "agent") {
    return <AgentLayout>{children}</AgentLayout>;
  }

  if (user.role === "customer") {
    return <CustomerLayout>{children}</CustomerLayout>;
  }

  return children;
};

const AppRoutes = () => {
  const location = useLocation();
  const { user } = useAuth();
  const isAdminArea = location.pathname.startsWith("/admin") || location.pathname.startsWith("/agent") || user?.role === "admin" || user?.role === "agent" || user?.role === "customer";
  const showNavbar = !isAdminArea && !["/login", "/register", "/register-organization"].includes(location.pathname);

  return (
    <>
      {showNavbar && <Navbar />}

      <Routes>
        <Route
          path="/"
          element={
            <Navigate
              to="/login"
              replace
            />
          }
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/register-organization"
          element={<OrganizationRegister />}
        />

        {/* Customer */}

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute roles={["customer"]}>
              <CustomerDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/tickets"
          element={
            <ProtectedRoute roles={["customer"]}>
              <MyTickets />
            </ProtectedRoute>
          }
        />

        <Route
          path="/tickets/create"
          element={
            <ProtectedRoute roles={["customer"]}>
              <Navigate to="/tickets?create=1" replace />
            </ProtectedRoute>
          }
        />

        <Route
          path="/tickets/:id"
          element={
            <ProtectedRoute roles={["customer"]}>
              <CustomerTicketDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/feedback"
          element={
            <ProtectedRoute roles={["customer"]}>
              <CustomerFeedback />
            </ProtectedRoute>
          }
        />

        <Route
          path="/ratings"
          element={
            <ProtectedRoute roles={["customer"]}>
              <CustomerRatings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/help-support"
          element={
            <ProtectedRoute roles={["customer"]}>
              <CustomerHelpSupport />
            </ProtectedRoute>
          }
        />

        {/* Agent */}

        <Route
          path="/agent/dashboard"
          element={
            <ProtectedRoute roles={["agent"]}>
              <AgentDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/agent/tickets"
          element={
            <ProtectedRoute roles={["agent"]}>
              <AssignedTickets />
            </ProtectedRoute>
          }
        />

        <Route
          path="/agent/tickets/:id"
          element={
            <ProtectedRoute roles={["agent"]}>
              <AgentTicketDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/agent/customers"
          element={
            <ProtectedRoute roles={["agent"]}>
              <AgentCustomers />
            </ProtectedRoute>
          }
        />

        {/* Admin */}

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/tickets"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminTickets />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/agents"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminAgents />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/customers"
          element={
            <ProtectedRoute roles={["admin"]}>
              <AdminCustomers />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/sla"
          element={
            <ProtectedRoute roles={["admin"]}>
              <SlaManagement />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/breaches"
          element={<Navigate to="/admin/sla" replace />}
        />


        <Route
          path="/profile"
          element={
            <ProtectedRoute roles={["customer", "agent", "admin"]}>
              <Profile />
            </ProtectedRoute>
          }
        />

        <Route
         path="/notifications"
         element={
           <ProtectedRoute roles={["customer","agent","admin"]}>
             <Notifications />
            </ProtectedRoute>
          }
        />
        
      </Routes>
    </>
  );
};

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;