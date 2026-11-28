
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Ticket, Users, UserRound, Clock3,
  AlertTriangle, ChartNoAxesCombined, Menu, X,
  Moon, Sun, LogOut, Headset, ChevronLeft, ChevronRight
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import NotificationBell from "./NotificationBell";
import "./AdminLayout.css";

const navigation = [
  { label: "Overview", path: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Ticket Queue", path: "/admin/tickets", icon: Ticket },
  { label: "Support Agents", path: "/admin/agents", icon: Users },
  { label: "Customers", path: "/admin/customers", icon: UserRound },
  { label: "SLA Policies", path: "/admin/sla", icon: Clock3 },
  { label: "SLA Breaches", path: "/admin/breaches", icon: AlertTriangle },
  { label: "Reports & Insights", path: "/admin/analytics", icon: ChartNoAxesCombined }
];

const AdminLayout = ({ children }) => {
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
    <div className={`rf-admin-shell ${collapsed ? "is-collapsed" : ""}`}>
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
            <span className="rf-admin-brand-name">ResolveFlow<small>SUPPORT OPERATIONS</small></span>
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

        {!collapsed && <div className="rf-admin-nav-caption">WORKSPACE</div>}
        <nav className="rf-admin-nav">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/admin/dashboard"}
              title={collapsed ? label : undefined}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `rf-admin-nav-link ${isActive ? "active" : ""}`}
            >
              <Icon size={19} />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        {!collapsed && (
          <div className="rf-admin-sidebar-help">
            <div className="rf-admin-help-icon"><Headset size={19} /></div>
            <strong>Need a hand?</strong>
            <p>Keep your support team moving smoothly.</p>
            <span>Support workspace</span>
          </div>
        )}

        <div className="rf-admin-profile">
          <div className="rf-admin-avatar">
            {(user?.name || "A").charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="rf-admin-profile-info">
              <strong>{user?.name || "Administrator"}</strong>
              <span>Workspace Admin</span>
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
            <span>Workspace</span><b>/</b><strong>Support operations</strong>
          </div>
          <div className="rf-admin-top-actions">
            <button
              className="rf-admin-theme-toggle"
              onClick={toggleTheme}
              title="Toggle theme"
            >{theme === "light" ? <Moon size={18} /> : <Sun size={18} />}</button>
            <NotificationBell />
            <div className="rf-admin-top-user">
              <span className="rf-admin-avatar small">{(user?.name || "A").charAt(0).toUpperCase()}</span>
              <span>{user?.name || "Admin"}</span>
            </div>
          </div>
        </header>

        <main className="rf-admin-content">{children}</main>
      </div>
    </div>
  );
};

export default AdminLayout;
