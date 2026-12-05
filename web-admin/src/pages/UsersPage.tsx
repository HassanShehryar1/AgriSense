import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  createUser,
  listUsers,
  updateUser,
  type NewUser,
  type Role,
  type User,
} from "../api";
import Dialog from "../components/Dialog";
import plusDark from "../assets/icons/plus-dark.svg";
import plusWhite from "../assets/icons/plus-white.svg";
import "./UsersPage.css";

// AG-9 / AU-02: Farms & users screen (Figma PID4)

const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  owner: "Owner",
  supervisor: "Supervisor",
  worker: "Worker",
};
const ROLES: Role[] = ["admin", "owner", "supervisor", "worker"];
const FARM_ROLES: Role[] = ["owner", "supervisor", "worker"];

type Filter = "all" | Role;
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All roles" },
  { value: "owner", label: "Owner" },
  { value: "supervisor", label: "Supervisor" },
  { value: "worker", label: "Worker" },
  { value: "admin", label: "Admin" },
];

const emptyForm: NewUser = {
  full_name: "",
  phone: "",
  email: "",
  password: "",
  role: "worker",
  farm_id: "",
  preferred_language: "ur",
};

// Farm names come with the farm API (AG-15); until then show a short farm ID.
function farmLabel(user: User): string {
  if (user.role === "admin") return "All farms";
  return user.farm_id ? `Farm ${user.farm_id.slice(0, 8)}` : "-";
}

function withLoginHint(message: string): string {
  if (message === "Login required" || message.startsWith("Session")) {
    return `${message}. Until login (AG-6) is ready, run "python -m scripts.seed_dev" in backend/ and save the token with localStorage.setItem("token", "...").`;
  }
  return message;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const loadUsers = () =>
    listUsers()
      .then((data) => {
        setUsers(data);
        setError(null);
      })
      .catch((e: Error) => setError(withLoginHint(e.message)))
      .finally(() => setLoading(false));

  useEffect(() => {
    loadUsers();
  }, []);

  const shown = useMemo(
    () => (filter === "all" ? users : users.filter((u) => u.role === filter)),
    [users, filter],
  );
  const farmCount = new Set(users.map((u) => u.farm_id).filter(Boolean)).size;
  const inactiveCount = users.filter((u) => !u.is_active).length;

  return (
    <div className="users-page">
      <header className="page-header">
        <div>
          <h1>Farms &amp; users</h1>
          <p>Invite people and give each one a role.</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled
            title="Farm management comes with the farm API (AG-15)"
          >
            <img src={plusDark} alt="" width={18} height={18} />
            Add farm
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setInviteOpen(true)}>
            <img src={plusWhite} alt="" width={18} height={18} />
            Invite user
          </button>
        </div>
      </header>

      <section className="stat-grid" aria-label="Summary">
        <StatCard label="Farms" value={farmCount} note="Farms with at least one user" />
        <StatCard
          label="Users"
          value={users.length}
          note={inactiveCount ? `${inactiveCount} inactive` : "All active"}
        />
        <StatCard label="Roles" value={ROLES.length} note="Admin, Owner, Supervisor, Worker" />
      </section>

      <div className="chips" role="group" aria-label="Filter by role">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className={`chip${filter === f.value ? " chip-active" : ""}`}
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      <div className="table-card">
        <table className="users-table">
          <colgroup>
            <col style={{ width: "29.2%" }} />
            <col style={{ width: "21.4%" }} />
            <col style={{ width: "22.6%" }} />
            <col style={{ width: "17.4%" }} />
            <col style={{ width: "9.4%" }} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Role</th>
              <th scope="col">Farm</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="empty">
                  Loading users…
                </td>
              </tr>
            ) : shown.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty">
                  No users found.
                </td>
              </tr>
            ) : (
              shown.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="user-name">{u.full_name}</div>
                    <div className="user-sub">{u.email ?? u.phone}</div>
                  </td>
                  <td>{ROLE_LABEL[u.role]}</td>
                  <td title={u.farm_id ?? undefined}>{farmLabel(u)}</td>
                  <td>
                    <span className={`pill ${u.is_active ? "pill-active" : "pill-inactive"}`}>
                      {u.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => setEditing(u)}
                      aria-label={`Edit ${u.full_name}`}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {inviteOpen && (
        <InviteUserDialog
          onClose={() => setInviteOpen(false)}
          onSaved={() => {
            setInviteOpen(false);
            loadUsers();
          }}
        />
      )}
      {editing && (
        <EditUserDialog
          user={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            loadUsers();
          }}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">{note}</div>
    </div>
  );
}

interface DialogActions {
  onClose: () => void;
  onSaved: () => void;
}

function InviteUserDialog({ onClose, onSaved }: DialogActions) {
  const [form, setForm] = useState<NewUser>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isAdmin = form.role === "admin";

  const update = <K extends keyof NewUser>(key: K, value: NewUser[K]) =>
    setForm({ ...form, [key]: value });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createUser({
        ...form,
        email: form.email || undefined,
        farm_id: isAdmin ? undefined : form.farm_id || undefined,
      });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog title="Invite user" onClose={onClose}>
      <form className="form" onSubmit={handleSubmit}>
        <label>
          Full name
          <input
            required
            autoFocus
            value={form.full_name}
            onChange={(e) => update("full_name", e.target.value)}
          />
        </label>
        <label>
          Phone
          <input
            required
            placeholder="03xx xxxxxxx"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
          />
        </label>
        <label>
          Email (optional)
          <input
            type="email"
            value={form.email ?? ""}
            onChange={(e) => update("email", e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
          />
          <span className="hint">At least 8 characters.</span>
        </label>
        <label>
          Role
          <select value={form.role} onChange={(e) => update("role", e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </label>
        {!isAdmin && (
          <label>
            Farm ID
            <input
              required
              value={form.farm_id ?? ""}
              onChange={(e) => update("farm_id", e.target.value)}
            />
            <span className="hint">Owners, supervisors and workers must belong to a farm.</span>
          </label>
        )}
        <label>
          Language
          <select
            value={form.preferred_language}
            onChange={(e) => update("preferred_language", e.target.value as "ur" | "en")}
          >
            <option value="ur">Urdu</option>
            <option value="en">English</option>
          </select>
        </label>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Invite user"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function EditUserDialog({ user, onClose, onSaved }: DialogActions & { user: User }) {
  const [role, setRole] = useState<Role>(user.role);
  const [active, setActive] = useState(user.is_active);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isAdmin = user.role === "admin";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const changes: { role?: Role; is_active?: boolean } = {};
    if (role !== user.role) changes.role = role;
    if (active !== user.is_active) changes.is_active = active;
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateUser(user.id, changes);
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog title={`Edit ${user.full_name}`} onClose={onClose}>
      <p className="dialog-sub">
        {user.email ?? user.phone} · {farmLabel(user)}
      </p>
      <form className="form" onSubmit={handleSubmit}>
        <label>
          Role
          <select
            value={role}
            disabled={isAdmin}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            {(isAdmin ? (["admin"] as Role[]) : FARM_ROLES).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
          {isAdmin && <span className="hint">An admin cannot be moved to a farm role.</span>}
        </label>
        <label>
          Status
          <select
            value={active ? "active" : "inactive"}
            onChange={(e) => setActive(e.target.value === "active")}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {!active && user.is_active && (
            <span className="hint">This user will be logged out on all devices.</span>
          )}
        </label>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
