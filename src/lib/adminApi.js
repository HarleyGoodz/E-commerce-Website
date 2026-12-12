import { supabase } from './supabaseClient';

// Allowed next statuses. The database is the authority; this only decides which buttons to show.
export const NEXT_STATUSES = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Preparing', 'Cancelled'],
  Preparing: ['Shipped'],
  Shipped: ['Completed'],
  Completed: [],
  Cancelled: [],
};

export async function getDashboardStats() {
  const { data, error } = await supabase.rpc('admin_dashboard_stats');
  if (error) throw error;
  return data;
}

export async function listOrders() {
  const { data, error } = await supabase
    .from('orders')
    .select('id, order_number, customer_name, created_at, total, payment_method, status')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw error;
  return data;
}

export async function getOrder(id) {
  const { data: order, error } = await supabase
    .from('orders').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!order) return null;
  const { data: items, error: itemsError } = await supabase
    .from('order_items').select('*').eq('order_id', id).order('id');
  if (itemsError) throw itemsError;
  return { order, items };
}

export async function changeOrderStatus(id, status) {
  const { data, error } = await supabase.rpc('update_order_status', {
    p_order_id: id,
    p_new_status: status,
  });
  if (error) throw error;
  return data; // { ok: true, status } or { ok: false, error }
}

export async function listCustomers() {
  const { data, error } = await supabase.rpc('admin_customers');
  if (error) throw error;
  return data;
}

const PRODUCT_COLUMNS =
  'id, name, description, image_url, price, stock, is_active, category_id, categories(name)';

export async function listAdminProducts() {
  const { data, error } = await supabase
    .from('products').select(PRODUCT_COLUMNS).order('name');
  if (error) throw error;
  return data;
}

export async function getAdminProduct(id) {
  const { data, error } = await supabase
    .from('products').select(PRODUCT_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function createProduct(values) {
  const { error } = await supabase.from('products').insert(values);
  if (error) throw error;
}

export async function updateProduct(id, values) {
  const { data, error } = await supabase
    .from('products').update(values).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Product not found or not allowed.');
}

export async function setProductActive(id, isActive) {
  return updateProduct(id, { is_active: isActive });
}

// The database blocks this with a foreign-key error (code 23503) if the product is on any order.
export async function deleteProduct(id) {
  const { data, error } = await supabase
    .from('products').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Product not found or not allowed.');
}

export async function listAdminCategories() {
  const { data, error } = await supabase
    .from('categories').select('id, name, products(count)').order('name');
  if (error) throw error;
  return data.map((c) => ({
    id: c.id,
    name: c.name,
    productCount: c.products?.[0]?.count ?? 0,
  }));
}

export async function createCategory(name) {
  const { error } = await supabase.from('categories').insert({ name: name.trim() });
  if (error) throw error;
}

export async function renameCategory(id, name) {
  const { data, error } = await supabase
    .from('categories').update({ name: name.trim() }).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Category not found or not allowed.');
}

export async function deleteCategory(id) {
  const { data, error } = await supabase
    .from('categories').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('Category not found or not allowed.');
}