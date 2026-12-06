import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import "./AdminLayout.css";

interface NavEntry {
  label: string;
  to?: string;
}

// Items without a route are built in later sprints.
const NAV: NavEntry[] = [
  { label: "Dashboard", to: "/" },
  { label: "Farms & Users", to: "/users" },
  { label: "Crops" },
  { label: "Dairy" },
  { label: "Tasks" },
  { label: "Disease Review" },
  { label: "Audit Log" },
];

const ROLE_NAME: Record<string, string> = { admin: "Admin", owner: "Owner" };

export default function AdminLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <div className="brand">AgriSense</div>
        <nav aria-label="Main">
          <ul>
            {NAV.map((item) => (
              <li key={item.label}>
                {item.to ? (
                  <NavLink
                    to={item.to}
                    end
                    className={({ isActive }) =>
                      `nav-item${isActive ? " nav-item-active" : ""}`
                    }
                  >
                    {item.label}
                  </NavLink>
                ) : (
                  <span
                    className="nav-item nav-item-disabled"
                    aria-disabled="true"
                    title="Coming in a later sprint"
                  >
                    {item.label}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </nav>
        {user && (
          <div className="sidebar-user">
            <div className="sidebar-user-name">{user.full_name}</div>
            <div className="sidebar-user-role">{ROLE_NAME[user.role] ?? user.role}</div>
            <button type="button" className="btn btn-secondary sidebar-logout" onClick={logout}>
              Log out
            </button>
          </div>
        )}
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
