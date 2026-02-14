import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import HubHome from "./HubHome";
import CardLanding from "./pages/CardLanding";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HubHome />} />
        <Route path="/hub" element={<HubHome />} />
        <Route path="/card" element={<CardLanding />} />
        <Route path="*" element={<Navigate to="/card" replace />} />
      </Routes>
    </HashRouter>
  );
}
