import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function AdminLogin() {
  const { session, isAdmin, loading, signIn, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && session && isAdmin) return <Navigate to="/admin" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    const { error: authError } = await signIn(email.trim(), password);
    setBusy(false);
    if (authError) setError('Invalid email or password.');
  };

  return (
    <div className="container login-box">
      <h1>Admin login</h1>
      <p className="notice">
        Demo admin area. Use the demo credentials from the README, and never reuse a real password here.
      </p>

      {!loading && session && !isAdmin && (
        <div className="alert" role="alert">
          <p>This account is signed in but is not an admin.</p>
          <button type="button" className="btn secondary" onClick={signOut}>Sign out</button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="form">
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </div>
        {error && <p className="alert" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button>
      </form>
    </div>
  );
}