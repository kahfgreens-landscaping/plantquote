import { useState } from 'react';
import { Lock, User, ArrowRight } from 'lucide-react';

const PORTAL_AUTH_KEY = 'kahfgreens_portal_auth_v1';
const VALID_USER = 'kahfgreens';
const VALID_PASS = 'UAE12345*';

export function isPortalUnlocked() {
  try {
    return sessionStorage.getItem(PORTAL_AUTH_KEY) === '1';
  } catch {
    return false;
  }
}

export default function PortalLoginGate({ onUnlock }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (username.trim().toLowerCase() === VALID_USER && password === VALID_PASS) {
      try {
        sessionStorage.setItem(PORTAL_AUTH_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      onUnlock();
    } else {
      setError('Invalid username or password. Please try again.');
    }
  }

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden bg-[#0C261B]">
      <img
        src="/hero-garden.webp"
        alt="Kahf Greens UAE Landscaping"
        className="absolute inset-0 w-full h-full object-cover opacity-55"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#0A2016]/90 via-[#123828]/80 to-[#0C261B]/90" />

      <div className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-md rounded-3xl border border-white/40 shadow-2xl p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-3">
          <img
            src="/logo.png"
            alt="Kahf Greens Logo"
            className="h-16 w-auto mx-auto object-contain"
          />
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#14452F]">
              Kahf Greens
            </h1>
            <p className="text-xs font-medium text-[#4A785E]">
              Al Kahf Al Akhdar Landscaping and Gardening Works LLC • UAE
            </p>
          </div>
          <p className="text-xs text-[#6B726E] pt-1">
            Sign in to explore our UAE plant catalog and build your landscaping quote.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 text-center font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1B4332] mb-1.5">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoFocus
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF8F2] border border-[#E2D9C8] text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1B4332] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF8F2] border border-[#E2D9C8] text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#1B4332] hover:bg-[#23533E] text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
          >
            <span>Enter Landscaping Portal</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-[11px] text-center text-[#6B726E]">
          Need access? Contact{' '}
          <a href="mailto:info@kahfgreens.ae" className="text-[#1B4332] font-semibold underline">
            info@kahfgreens.ae
          </a>{' '}
          •{' '}
          <a href="tel:+971565096880" className="text-[#1B4332] font-semibold underline">
            +971 56 509 6880
          </a>
        </p>
      </div>
    </div>
  );
}
