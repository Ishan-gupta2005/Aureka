import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import ScanPage from "./pages/ScanPage";
import AssetsPage from "./pages/AssetsPage";
import GraphPage from "./pages/GraphPage";
import FindingsPage from "./pages/FindingsPage";
import VulnsPage from "./pages/VulnsPage";
import ApisPage from "./pages/ApisPage";
import SupplyChainPage from "./pages/SupplyChainPage";
import ThreatIntelPage from "./pages/ThreatIntelPage";
import MonitoringPage from "./pages/MonitoringPage";
import ReportsPage from "./pages/ReportsPage";

function AppLayout({ children }) {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-900">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}

// Prototype: console routes are open (demo analyst); production adds SSO/RBAC as in CloudSecure.
const app = [
  ["/dashboard", DashboardPage], ["/scan", ScanPage], ["/assets", AssetsPage], ["/graph", GraphPage],
  ["/findings", FindingsPage], ["/vulnerabilities", VulnsPage], ["/apis", ApisPage], ["/supply-chain", SupplyChainPage], ["/threat-intel", ThreatIntelPage],
  ["/monitoring", MonitoringPage], ["/reports", ReportsPage],
];

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        {app.map(([path, P]) => <Route key={path} path={path} element={<AppLayout key={path}><P /></AppLayout>} />)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
