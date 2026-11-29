import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Ticket, PlusCircle, MessageSquare,
  Star, Menu, X, Moon, Sun, LogOut, Headset,
  ChevronLeft, ChevronRight, UserRound
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import NotificationBell from "./NotificationBell";
import "./AdminLayout.css";
import "./CustomerTheme.css";

const navigation = [
  { label: "Overview", path: "/dashboard", icon: LayoutDashboard, end: true },
  { label: "My Tickets", path: "/tickets", icon: Ticket, end: true },
  { label: "Create Ticket", path: "/tickets/create", icon: PlusCircle, end: true },
  { label: "Feedback", path: "/feedback", icon: MessageSquare },
  { label: "Ratings", path: "/ratings", icon: Star }
];

const CustomerLayout = ({ children }) => {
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
    <div className={`rf-admin-shell rf-customer-shell ${collapsed ? "is-collapsed" : ""}`}>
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
              ResolveFlow<small>CUSTOMER PORTAL</small>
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

        {!collapsed && <div className="rf-admin-nav-caption">YOUR WORKSPACE</div>}

        <nav className="rf-admin-nav">
          {navigation.map(({ label, path, icon: Icon, end }) => (
            <NavLink
              key={path}
              to={path}
              end={end}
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
            <strong>We're here to help</strong>
            <p>Track your requests and stay connected with our support team.</p>
            <span>Customer support</span>
          </div>
        )}

        <div className="rf-admin-profile">
          <div className="rf-admin-avatar">
            {(user?.name || "C").charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="rf-admin-profile-info">
              <strong>{user?.name || "Customer"}</strong>
              <span>Customer account</span>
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
            <span>Workspace</span><b>/</b><strong>Customer portal</strong>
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
                {(user?.name || "C").charAt(0).toUpperCase()}
              </span>
              <span>{user?.name || "Customer"}</span>
              <UserRound size={15} />
            </button>
          </div>
        </header>

        <main className="rf-admin-content">{children}</main>
      </div>
    </div>
  );
};

export default CustomerLayout;
