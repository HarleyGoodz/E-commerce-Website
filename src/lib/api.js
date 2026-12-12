import { supabase } from './supabaseClient';

export async function fetchCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name')
    .order('name');
  if (error) throw error;
  return data;
}

// Customer site: ALWAYS filter to active products
export async function fetchProducts() {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, description, image_url, price, stock, category_id, categories(name)')
    .eq('is_active', true)
    .order('name');
  if (error) throw error;
  return data;
}

export async function fetchProduct(id) {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, description, image_url, price, stock, category_id, categories(name)')
    .eq('id', id)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw error;
  return data; // null if missing or inactive
}

export async function fetchRelated(categoryId, excludeId) {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, description, image_url, price, stock, category_id, categories(name)')
    .eq('is_active', true)
    .eq('category_id', categoryId)
    .neq('id', excludeId)
    .order('name')
    .limit(3);
  if (error) throw error;
  return data;
}

export async function fetchProductsByIds(ids) {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from('products')
    .select('id, name, price, stock')
    .eq('is_active', true)   // inactive products simply won't come back
    .in('id', ids);
  if (error) throw error;
  return data;
}