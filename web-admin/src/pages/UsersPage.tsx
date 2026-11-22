import { useEffect, useState, type FormEvent } from "react";
import { createUser, listUsers, updateUser, type NewUser, type Role, type User } from "../api";

const ROLES: Role[] = ["admin", "owner", "supervisor", "worker"];

const emptyForm: NewUser = {
  full_name: "",
  phone: "",
  email: "",
  password: "",
  role: "worker",
  farm_id: "",
  preferred_language: "ur",
};

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [form, setForm] = useState<NewUser>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = () =>
    listUsers()
      .then(setUsers)
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    loadUsers();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createUser({
        ...form,
        email: form.email || undefined,
        farm_id: form.farm_id || undefined,
      });
      setForm(emptyForm);
      await loadUsers();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleUpdate(id: string, changes: { role?: Role; is_active?: boolean }) {
    setError(null);
    try {
      await updateUser(id, changes);
      await loadUsers();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <main>
      <h1>Users</h1>
      {error && <p role="alert">{error}</p>}

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Phone</th>
            <th>Email</th>
            <th>Role</th>
            <th>Farm ID</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.full_name}</td>
              <td>{u.phone}</td>
              <td>{u.email ?? "-"}</td>
              <td>
                {u.role === "admin" ? (
                  "admin"
                ) : (
                  <select
                    value={u.role}
                    onChange={(e) => handleUpdate(u.id, { role: e.target.value as Role })}
                  >
                    {ROLES.filter((r) => r !== "admin").map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                )}
              </td>
              <td>{u.farm_id ?? "-"}</td>
              <td>{u.is_active ? "Active" : "Inactive"}</td>
              <td>
                <button onClick={() => handleUpdate(u.id, { is_active: !u.is_active })}>
                  {u.is_active ? "Deactivate" : "Activate"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Add user</h2>
      <form onSubmit={handleSubmit}>
        <input
          placeholder="Full name"
          value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          required
        />
        <input
          placeholder="Phone"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          required
        />
        <input
          placeholder="Email (optional)"
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          placeholder="Password (min 8 characters)"
          type="password"
          minLength={8}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
        <select
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <input
          placeholder="Farm ID (not needed for admin)"
          value={form.farm_id}
          onChange={(e) => setForm({ ...form, farm_id: e.target.value })}
        />
        <select
          value={form.preferred_language}
          onChange={(e) =>
            setForm({ ...form, preferred_language: e.target.value as "ur" | "en" })
          }
        >
          <option value="ur">Urdu</option>
          <option value="en">English</option>
        </select>
        <button type="submit">Add user</button>
      </form>
    </main>
  );
}
