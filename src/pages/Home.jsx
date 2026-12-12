import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <div>
      <h1>Welcome to Bean &amp; Brew</h1>
      <p>Banner, categories and featured products coming next.</p>
      <Link to="/shop">Browse the shop</Link>
    </div>
  );
}