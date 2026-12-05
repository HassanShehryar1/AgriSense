import { BrowserRouter, Route, Routes } from "react-router-dom";
import AdminLayout from "./components/AdminLayout";
import UsersPage from "./pages/UsersPage";

function Dashboard() {
  return (
    <header className="page-header">
      <div>
        <h1>Dashboard</h1>
        <p>Coming in a later sprint.</p>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/users" element={<UsersPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
