import { Link, NavLink, Outlet } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function Layout() {
  const { count } = useCart();
  return (
    <>
      <header className="nav">
        <Link to="/" className="brand">Bean &amp; Brew</Link>
        <nav>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/shop">Shop</NavLink>
          <NavLink to="/cart">Cart ({count})</NavLink>
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">
        <p>Demo store with fictional data. Contact (sample only): hello@example.com</p>
      </footer>
    </>
  );
}