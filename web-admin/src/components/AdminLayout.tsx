import { NavLink, Outlet } from "react-router-dom";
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

export default function AdminLayout() {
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
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
