import { BrowserRouter, Routes, Route, Link } from "react-router-dom";

function Dashboard() {
  return <h1>AgriSense Admin – Dashboard</h1>;
}

function Users() {
  return <h1>Users (coming in AG-9)</h1>;
}

export default function App() {
  return (
    <BrowserRouter>
      <nav>
        <Link to="/">Dashboard</Link> | <Link to="/users">Users</Link>
      </nav>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/users" element={<Users />} />
      </Routes>
    </BrowserRouter>
  );
}