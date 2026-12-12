import { Link, NavLink, Outlet } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function Layout() {
  const { count } = useCart();
  return (
    <>
      <header className="nav">
        <Link to="/" className="brand">Bean &amp; Brew</Link>
        <nav>
          <NavLink to="/home">Home</NavLink>
          <NavLink to="/shop">Shop</NavLink>
          <NavLink to="/cart">Cart ({count})</NavLink>
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">
  <p><strong>Bean &amp; Brew</strong>: demo store, all data is fictional.</p>
  <p>Sample contact (fictional): hello@example.com · +63 000 000 0000 · Sample St., Cebu City</p>
  <p>
    <a href="https://facebook.com" target="_blank" rel="noreferrer">Facebook</a>{' · '}
    <a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram</a>{' · '}
    <a href="https://x.com" target="_blank" rel="noreferrer">X</a>
  </p>
</footer>
    </>
  );
}