import { Link, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./auth/AuthContext";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Inventory from "./pages/Inventory";
import InvoicePrint from "./pages/InvoicePrint";
import Login from "./pages/Login";
import NewPurchase from "./pages/NewPurchase";
import Parties from "./pages/Parties";
import POS from "./pages/POS";
import Products from "./pages/Products";
import Purchases from "./pages/Purchases";
import Reports from "./pages/Reports";
import Sales from "./pages/Sales";
import Settings from "./pages/Settings";

function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-ink-50 px-6 text-center">
      <p className="font-display text-5xl font-bold text-ink-950">404</p>
      <p className="text-sm text-ink-500">This page is not part of the pharmacy demo.</p>
      <Link to="/" className="btn-primary mt-2">Back to dashboard</Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="sales/new" element={<POS />} />
        <Route path="sales" element={<Sales />} />
        <Route path="products" element={<Products />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="purchases" element={<Purchases />} />
        <Route path="purchases/new" element={<NewPurchase />} />
        <Route path="customers" element={<Parties kind="customer" />} />
        <Route path="vendors" element={<Parties kind="vendor" />} />
        <Route path="technicians" element={<Parties kind="technician" />} />
        <Route path="staff" element={<Parties kind="staff" />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route
        path="print/sale/:id"
        element={
          <RequireAuth>
            <InvoicePrint />
          </RequireAuth>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
