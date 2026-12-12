import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AdminLayout() {
  const { loading, session, isAdmin, signOut } = useAuth();

  if (loading) return <p className="container">Checking access…</p>;
  if (!session || !isAdmin) return <Navigate to="/admin/login" replace />;

  return (
    <>
      <header className="nav admin-nav">
        <strong>Admin · Bean &amp; Brew</strong>
        <nav>
          <NavLink to="/admin" end>Dashboard</NavLink>
          <NavLink to="/admin/orders">Orders</NavLink>
          <NavLink to="/admin/customers">Customers</NavLink>
          <NavLink to="/admin/products">Products</NavLink>
            <NavLink to="/admin/categories">Categories</NavLink>
          <Link to="/home">View store</Link>
          <button className="btn secondary" onClick={signOut}>Log out</button>
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}