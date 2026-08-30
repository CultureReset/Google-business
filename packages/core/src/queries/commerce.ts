import type { Client } from '../supabase.js';
import type { Tables, TablesInsert } from '../db/database.types.js';

// ------------------------------------------------------------------ products
export async function listProductCollections(db: Client, locationId: string) {
  const { data, error } = await db
    .from('product_collections')
    .select('*, products ( * )')
    .eq('location_id', locationId)
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}

export async function listProducts(db: Client, locationId: string) {
  const { data, error } = await db
    .from('products')
    .select('*, media ( url, thumbnail_url )')
    .eq('location_id', locationId)
    .is('deleted_at', null)
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}

export async function upsertProduct(db: Client, input: TablesInsert<'products'>) {
  const { data, error } = await db.from('products').upsert(input).select().single();
  if (error) throw error;
  return data;
}

export async function deleteProduct(db: Client, id: string) {
  const { error } = await db.from('products').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

// ------------------------------------------------------------------ services
export async function listServices(db: Client, locationId: string) {
  const { data, error } = await db
    .from('services')
    .select('*, service_categories ( id, name )')
    .eq('location_id', locationId)
    .is('deleted_at', null)
    .order('sort_order');
  if (error) throw error;
  return data ?? [];
}

export async function upsertService(db: Client, input: TablesInsert<'services'>) {
  const { data, error } = await db.from('services').upsert(input).select().single();
  if (error) throw error;
  return data;
}

export async function deleteService(db: Client, id: string) {
  const { error } = await db.from('services').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------- menu
export async function getMenu(db: Client, locationId: string) {
  const { data, error } = await db
    .from('menus')
    .select('*, menu_sections ( *, menu_items ( * ) )')
    .eq('location_id', locationId)
    .order('sort_order')
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertMenuItem(db: Client, input: TablesInsert<'menu_items'>) {
  const { data, error } = await db.from('menu_items').upsert(input).select().single();
  if (error) throw error;
  return data;
}

export async function deleteMenuItem(db: Client, id: string) {
  const { error } = await db.from('menu_items').delete().eq('id', id);
  if (error) throw error;
}

export const DIETARY_LABEL: Record<string, string> = {
  vegan: 'Vegan',
  vegetarian: 'Vegetarian',
  gluten_free: 'Gluten-free',
  halal: 'Halal',
  kosher: 'Kosher',
  spicy: 'Spicy',
};

export type Product = Tables<'products'>;
export type Service = Tables<'services'>;
export type MenuItem = Tables<'menu_items'>;
