import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import AuthPage from "./pages/AuthPage";
import MatchingPage from "./pages/MatchingPage";
import SearchPage from "./pages/SearchPage";
import MessagesPage from "./pages/MessagesPage";
import ProfilePage from "./pages/ProfilePage";
import SecretDatingPage from "./pages/SecretDatingPage";
import AppShell from "./layouts/AppShell";
import BottomNav from "./components/BottomNav";

function ProtectedRoutes() {
  return (
    <AppShell>
      <Routes>
        <Route path="/matching" element={<MatchingPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/secret" element={<SecretDatingPage />} />
        <Route path="*" element={<Navigate to="/matching" replace />} />
      </Routes>
      <BottomNav />
    </AppShell>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <div className="p-6">Загрузка...</div>;
  if (!user) return <AuthPage />;

  return <ProtectedRoutes />;
}
