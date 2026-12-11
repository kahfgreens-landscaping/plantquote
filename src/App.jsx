import { useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import PortalPage from './pages/PortalPage';
import AdminPage from './pages/AdminPage';
import PortalLoginGate, { isPortalUnlocked } from './components/PortalLoginGate';

export default function App() {
  const [unlocked, setUnlocked] = useState(() => isPortalUnlocked());

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            unlocked ? (
              <PortalPage />
            ) : (
              <PortalLoginGate onUnlock={() => setUnlocked(true)} />
            )
          }
        />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </BrowserRouter>
  );
}
