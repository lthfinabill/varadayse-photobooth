import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { useAuth } from '../contexts/AuthContext';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    const errorMsg = await signIn(email, password);
    setSubmitting(false);
    if (errorMsg) setErr(errorMsg);
    else navigate('/admin');
  };

  return (
    <div className="min-h-app flex flex-col bg-[#E9ECE9] text-[#101014]">
      <Header />
      <main className="flex-1 flex items-center justify-center px-4">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-sm bg-[#D9D9D9] p-6 border-2 border-[#3D3D3F] shadow-vara-card space-y-4"
        >
          <div className="bg-[#8B1232] text-[#E9ECE9] px-4 py-2.5 font-bold">
            VARADAYSE ADMIN ACCESS
          </div>

          {err && <p className="text-xs text-[#8B1232] font-semibold">{err}</p>}

          <div>
            <label className="block text-xs font-bold mb-1">Staff Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#E9ECE9] border border-[#3D3D3F] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#E9ECE9] border border-[#3D3D3F] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-pop w-full bg-[#3D3D3F] hover:bg-[#2b2b2d] text-[#E9ECE9] py-2.5 text-sm font-bold"
          >
            {submitting ? 'Checking...' : 'Sign in to Studio Dashboard'}
          </button>
        </form>
      </main>
      <LiveTimeBadge />
    </div>
  );
};
