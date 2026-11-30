import { API_BASE_URL } from "../services/api";
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Ticket, Users, Menu, X,
  Moon, Sun, LogOut, Headset, ChevronLeft, ChevronRight
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import NotificationBell from "./NotificationBell";
import "./AdminLayout.css";
import "./AgentTheme.css";

const navigation = [
  { label: "Overview", path: "/agent/dashboard", icon: LayoutDashboard },
  { label: "My Tickets", path: "/agent/tickets", icon: Ticket },
  { label: "Customers", path: "/agent/customers", icon: Users }
];

const AgentLayout = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className={`rf-admin-shell rf-agent-shell ${collapsed ? "is-collapsed" : ""}`}>
      {mobileOpen && (
        <button
          className="rf-admin-mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`rf-admin-sidebar ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="rf-admin-brand">
          <span className="rf-admin-brand-icon"><Headset size={21} /></span>
          {!collapsed && (
            <span className="rf-admin-brand-name">
              ResolveFlow<small>AGENT WORKSPACE</small>
            </span>
          )}
          <button
            className="rf-admin-collapse"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
          </button>
          <button
            className="rf-admin-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          ><X size={20} /></button>
        </div>

        {!collapsed && <div className="rf-admin-nav-caption">MY WORKSPACE</div>}
        <nav className="rf-admin-nav">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/agent/dashboard"}
              title={collapsed ? label : undefined}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `rf-admin-nav-link ${isActive ? "active" : ""}`}
            >
              <Icon size={19} />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="rf-admin-profile">
          <div className="rf-admin-avatar">
            {user?.avatar_url ? (
              <img src={`${API_BASE_URL}${user.avatar_url}`} alt="Profile" />
            ) : (
              (user?.name || "A").charAt(0).toUpperCase()
            )}
          </div>
          {!collapsed && (
            <div className="rf-admin-profile-info">
              <strong>{user?.name || "Agent"}</strong>
              <span>Support Agent</span>
            </div>
          )}
          <button
            className="rf-admin-logout"
            onClick={handleLogout}
            title="Logout"
          ><LogOut size={18} /></button>
        </div>
      </aside>

      <div className="rf-admin-main">
        <header className="rf-admin-topbar">
          <button
            className="rf-admin-menu-button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          ><Menu size={21} /></button>
          <div className="rf-admin-breadcrumb">
            <span>Workspace</span><b>/</b><strong>My support desk</strong>
          </div>
          <div className="rf-admin-top-actions">
            <button
              className="rf-admin-theme-toggle"
              onClick={toggleTheme}
              title="Toggle theme"
            >{theme === "light" ? <Moon size={18} /> : <Sun size={18} />}</button>
            <NotificationBell />
            <button
              type="button"
              className="rf-admin-top-user"
              onClick={() => navigate("/profile")}
              title="My Profile"
            >
              <span className="rf-admin-avatar small">
                {user?.avatar_url ? (
                  <img src={`${API_BASE_URL}${user.avatar_url}`} alt="Profile" />
                ) : (
                  (user?.name || "A").charAt(0).toUpperCase()
                )}
              </span>
              <span>{user?.name || "Agent"}</span>
            </button>
          </div>
        </header>

        <main className="rf-admin-content">{children}</main>
      </div>
    </div>
  );
};

export default AgentLayout;
