import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

interface Business {
  id: string;
  name: string;
  slug: string;
  business_type: string | null;
}

interface Category {
  id: string;
  name: string;
}

interface StoreItem {
  id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  is_active: boolean;
}

interface CartEntry {
  item: StoreItem;
  quantity: number;
}

export default function App() {
  const [business, setBusiness] = useState<Business | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<StoreItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Customer checkout form state
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [placingOrder, setPlacingOrder] = useState<boolean>(false);
  const [orderSuccessId, setOrderSuccessId] = useState<string>('');

  // Store owner login state
  const [ownerEmail, setOwnerEmail] = useState<string>('');
  const [ownerPassword, setOwnerPassword] = useState<string>('');
  const [ownerSessionEmail, setOwnerSessionEmail] = useState<string>('');
  const [authStatus, setAuthStatus] = useState<string>('');

  useEffect(() => {
    void loadStoreData();
    void checkCurrentSession();
  }, []);

  async function checkCurrentSession() {
    const { data } = await supabase.auth.getSession();
    setOwnerSessionEmail(data.session?.user?.email ?? '');
  }

  async function loadStoreData() {
    setLoading(true);
    setErrorMsg('');

    try {
      const { data: biz, error: bizError } = await supabase
        .from('businesses')
        .select('id, name, slug, business_type')
        .eq('slug', 'laxmi-general-store')
        .single();

      if (bizError || !biz) {
        throw new Error(bizError?.message || 'Store nahi mila');
      }

      setBusiness(biz);

      const [{ data: cats, error: catError }, { data: prods, error: prodError }] =
        await Promise.all([
          supabase
            .from('categories')
            .select('id, name')
            .eq('business_id', biz.id)
            .order('name'),
          supabase
            .from('items')
            .select('id, category_id, name, description, price, is_active')
            .eq('business_id', biz.id)
            .eq('is_active', true)
            .order('name'),
        ]);

      if (catError) throw new Error(catError.message);
      if (prodError) throw new Error(prodError.message);

      setCategories(cats ?? []);
      setItems(prods ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Data load karne mein error aaya');
    } finally {
      setLoading(false);
    }
  }

  function addToCart(item: StoreItem) {
    setOrderSuccessId('');
    setCart((prev) => {
      const existing = prev.find((entry) => entry.item.id === item.id);
      if (existing) {
        return prev.map((entry) =>
          entry.item.id === item.id
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
  }

  function updateQuantity(itemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((entry) =>
          entry.item.id === itemId
            ? { ...entry, quantity: entry.quantity + delta }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  }

  const totalAmount = cart.reduce(
    (sum, entry) => sum + Number(entry.item.price) * entry.quantity,
    0
  );

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!business || cart.length === 0) return;

    if (!customerName.trim()) {
      setErrorMsg('Customer ka naam daalna zaroori hai.');
      return;
    }

    setPlacingOrder(true);
    setErrorMsg('');
    setOrderSuccessId('');

    try {
      const { data: orderRow, error: orderError } = await supabase
        .from('orders')
        .insert({
          business_id: business.id,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim() || null,
          customer_address: customerAddress.trim() || null,
          total_amount: totalAmount,
          status: 'pending',
        })
        .select('id')
        .single();

      if (orderError || !orderRow) {
        throw new Error(orderError?.message || 'Order save nahi ho paya');
      }

      const orderItemsPayload = cart.map((entry) => ({
        order_id: orderRow.id,
        item_id: entry.item.id,
        quantity: entry.quantity,
        price: entry.item.price,
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItemsPayload);

      if (itemsError) {
        throw new Error(itemsError.message);
      }

      setOrderSuccessId(orderRow.id);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Order place karne mein error aaya');
    } finally {
      setPlacingOrder(false);
    }
  }

  async function handleOwnerLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthStatus('Logging in...');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: ownerEmail.trim(),
      password: ownerPassword,
    });

    if (error) {
      setAuthStatus(`Login failed: ${error.message}`);
      return;
    }

    setOwnerSessionEmail(data.user?.email ?? '');
    setOwnerPassword('');
    setAuthStatus('Owner logged in successfully.');
  }

  async function handleOwnerLogout() {
    await supabase.auth.signOut();
    setOwnerSessionEmail('');
    setAuthStatus('Logged out.');
  }

  const visibleItems =
    selectedCategory === 'ALL'
      ? items
      : items.filter((item) => item.category_id === selectedCategory);

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: 16, fontFamily: 'sans-serif' }}>
      <h1>{business?.name ?? 'Laxmi General Store'}</h1>
      <p style={{ color: '#555' }}>
        Slug: <code>{business?.slug ?? 'laxmi-general-store'}</code>
      </p>

      {errorMsg && (
        <div style={{ padding: 12, background: '#fee2e2', color: '#991b1b', marginBottom: 16 }}>
          {errorMsg}
        </div>
      )}

      {orderSuccessId && (
        <div style={{ padding: 12, background: '#dcfce7', color: '#166534', marginBottom: 16 }}>
          Order place ho gaya! Order ID: <code>{orderSuccessId}</code>
        </div>
      )}

      {/* Category Filter */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <button type="button" onClick={() => setSelectedCategory('ALL')}>
          All Items
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Items List */}
      <h2>Available Items</h2>
      {loading ? (
        <p>Items load ho rahe hain...</p>
      ) : visibleItems.length === 0 ? (
        <p>Koi active item nahi mila.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {visibleItems.map((item) => (
            <li
              key={item.id}
              style={{
                border: '1px solid #ddd',
                borderRadius: 8,
                padding: 12,
                marginBottom: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <strong>{item.name}</strong>
                {item.description && <div style={{ fontSize: 13 }}>{item.description}</div>}
                <div>₹{Number(item.price).toFixed(2)}</div>
              </div>
              <button type="button" onClick={() => addToCart(item)}>
                Add to Cart
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Cart & Checkout */}
      <hr style={{ margin: '24px 0' }} />
      <h2>Cart ({cart.reduce((s, c) => s + c.quantity, 0)})</h2>
      {cart.length === 0 ? (
        <p>Cart khali hai.</p>
      ) : (
        <form onSubmit={handlePlaceOrder}>
          {cart.map((entry) => (
            <div key={entry.item.id} style={{ marginBottom: 8 }}>
              <strong>{entry.item.name}</strong> — ₹{Number(entry.item.price).toFixed(2)} x{' '}
              {entry.quantity}
              <button
                type="button"
                style={{ marginLeft: 8 }}
                onClick={() => updateQuantity(entry.item.id, -1)}
              >
                -
              </button>
              <button
                type="button"
                style={{ marginLeft: 4 }}
                onClick={() => updateQuantity(entry.item.id, 1)}
              >
                +
              </button>
            </div>
          ))}

          <p>
            <strong>Total: ₹{totalAmount.toFixed(2)}</strong>
          </p>

          <div style={{ marginBottom: 8 }}>
            <input
              type="text"
              placeholder="Customer Name *"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              style={{ width: '100%', padding: 8 }}
            />
          </div>
          <div style={{ marginBottom: 8 }}>
            <input
              type="text"
              placeholder="Phone Number"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              style={{ width: '100%', padding: 8 }}
            />
          </div>
          <div style={{ marginBottom: 8 }}>
            <input
              type="text"
              placeholder="Delivery Address"
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              style={{ width: '100%', padding: 8 }}
            />
          </div>

          <button type="submit" disabled={placingOrder}>
            {placingOrder ? 'Order save ho raha hai...' : 'Place Order'}
          </button>
        </form>
      )}

      {/* Store Owner Auth */}
      <hr style={{ margin: '24px 0' }} />
      <h3>Store Owner Login</h3>
      {ownerSessionEmail ? (
        <div>
          <p>
            Signed in as: <strong>{ownerSessionEmail}</strong>
          </p>
          <button type="button" onClick={handleOwnerLogout}>
            Sign Out
          </button>
        </div>
      ) : (
        <form onSubmit={handleOwnerLogin}>
          <div style={{ marginBottom: 8 }}>
            <input
              type="email"
              placeholder="Owner Email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              style={{ width: '100%', padding: 8 }}
            />
          </div>
          <div style={{ marginBottom: 8 }}>
            <input
              type="password"
              placeholder="Owner Password"
              value={ownerPassword}
              onChange={(e) => setOwnerPassword(e.target.value)}
              style={{ width: '100%', padding: 8 }}
            />
          </div>
          <button type="submit">Owner Sign In</button>
        </form>
      )}
      {authStatus && <p style={{ marginTop: 8 }}>{authStatus}</p>}
    </div>
  );
                        }
            
