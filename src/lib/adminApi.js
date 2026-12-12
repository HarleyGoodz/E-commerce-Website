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