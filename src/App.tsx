import { Navigate, Route, Routes } from 'react-router-dom';
import { Splash, useFamily } from './data/store';
import Layout from './components/Layout';
import Login from './pages/Login';
import { VerifyEmail, NotFamily, FamilySetup, Onboarding } from './pages/Gate';
import Home from './pages/Home';
import CalendarPage from './pages/Calendar';
import Routines from './pages/Routines';
import Notices from './pages/Notices';
import Chat from './pages/Chat';
import Albums from './pages/Albums';
import AlbumDetail from './pages/AlbumDetail';
import Settings from './pages/Settings';

export default function App() {
  const { phase } = useFamily();
  if (phase === 'loading') return <Splash />;
  if (phase === 'signedOut') return <Login />;
  if (phase === 'verify') return <VerifyEmail />;
  if (phase === 'notFamily') return <NotFamily />;
  if (phase === 'setup') return <FamilySetup />;
  if (phase === 'onboarding') return <Onboarding />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="routines" element={<Routines />} />
        <Route path="notices" element={<Notices />} />
        <Route path="chat" element={<Chat />} />
        <Route path="albums" element={<Albums />} />
        <Route path="albums/:id" element={<AlbumDetail />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
