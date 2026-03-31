import { useState } from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import { setAuthToken, getAuthToken } from './api/client';
import Inbox from './pages/Inbox';
import Attention from './pages/Attention';
import Events from './pages/Events';
import Settings from './pages/Settings';

function Login({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthToken(password);
    onLogin();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-xl shadow-md w-80">
        <h1 className="text-xl font-bold mb-1">LoveCookies</h1>
        <p className="text-sm text-gray-500 mb-6">Chatbot Dashboard</p>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full border rounded-lg px-3 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-pink-400"
        />
        <button
          type="submit"
          className="w-full bg-pink-500 text-white rounded-lg py-2 font-medium hover:bg-pink-600 transition"
        >
          Log in
        </button>
      </form>
    </div>
  );
}

const navItems = [
  { to: '/', label: 'Inbox' },
  { to: '/attention', label: 'Attention' },
  { to: '/events', label: 'Events' },
  { to: '/settings', label: 'Settings' },
];

export default function App() {
  const [authed, setAuthed] = useState(!!getAuthToken());

  if (!authed) {
    return <Login onLogin={() => setAuthed(true)} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <nav className="bg-white border-b px-6 py-3 flex items-center gap-8">
        <span className="font-bold text-lg text-pink-600">LoveCookies</span>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `text-sm font-medium ${isActive ? 'text-pink-600 border-b-2 border-pink-600 pb-1' : 'text-gray-500 hover:text-gray-800'}`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Inbox />} />
          <Route path="/attention" element={<Attention />} />
          <Route path="/events" element={<Events />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}
