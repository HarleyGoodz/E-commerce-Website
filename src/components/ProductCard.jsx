import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatPHP, toCents } from '../lib/money';

export default function ProductCard({ product, onMessage }) {
  const { addItem } = useCart();
  const out = product.stock < 1;

  return (
    <div className="card">
      <Link to={`/product/${product.id}`}>
        <img src={product.image_url} alt={product.name} />
      </Link>
      <h3>{product.name}</h3>
      <p className="muted">{product.categories?.name}</p>
      <p><strong>{formatPHP(toCents(product.price))}</strong></p>
      <p className={out ? 'out' : 'in'}>
        {out ? 'Out of Stock' : `${product.stock} in stock`}
      </p>
      <div className="card-actions">
        <Link className="btn secondary" to={`/product/${product.id}`}>View Details</Link>
        <button
          className="btn"
          disabled={out}
          onClick={() => {
            const r = addItem(product, 1);
            onMessage?.(r.ok ? `Added ${product.name} to cart.` : r.message);
          }}
        >
          Add to Cart
        </button>
      </div>
    </div>
  );
}