// Capa de datos: Supabase (compartido) o modo prueba (solo este dispositivo).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const DEFAULTS = {
  socio1: 'Socio 1',
  socio2: 'Socio 2',
  pct_socio1: 50,
  precio_retiro: 34,
  precio_domicilio: 39,
  costo_estimado: 10,
  mensaje_listo: '¡Hola {nombre}! 🍋 Tu lemon pie de LimonRoto ya está listo.',
};

export const demo = !SUPABASE_URL || !SUPABASE_ANON_KEY;
let sb = null;

const COLUMNS = {
  pedidos: ['id','cliente','telefono','cantidad','entrega','direccion','precio_unitario','pagado',
            'recibio','fecha_pedido','fecha_entrega','estado','notas'],
  gastos:  ['id','fecha','monto','descripcion','categoria','pago'],
};

const lsKey = t => 'limonroto_demo_' + t;
const lsGet = t => JSON.parse(localStorage.getItem(lsKey(t)) || (t === 'ajustes' ? '{}' : '[]'));
const lsSet = (t, v) => localStorage.setItem(lsKey(t), JSON.stringify(v));

function clean(table, row) {
  const out = {};
  for (const c of COLUMNS[table]) if (c in row) out[c] = row[c] === '' ? null : row[c];
  if (!out.id) out.id = crypto.randomUUID();
  return out;
}

export async function init() {
  if (demo) return;
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

export async function session() {
  if (demo) return { demo: true };
  const { data } = await sb.auth.getSession();
  return data.session;
}

export async function login(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error('Email o contraseña incorrectos');
}

export async function logout() { if (!demo) await sb.auth.signOut(); }

export async function list(table) {
  if (demo) return lsGet(table);
  const { data, error } = await sb.from(table).select('*');
  if (error) throw error;
  return data;
}

export async function save(table, row) {
  const r = clean(table, row);
  if (demo) {
    const all = lsGet(table).filter(x => x.id !== r.id);
    all.push(r); lsSet(table, all); return r;
  }
  const { data, error } = await sb.from(table).upsert(r).select().single();
  if (error) throw error;
  return data;
}

export async function remove(table, id) {
  if (demo) { lsSet(table, lsGet(table).filter(x => x.id !== id)); return; }
  const { error } = await sb.from(table).delete().eq('id', id);
  if (error) throw error;
}

export async function getAjustes() {
  if (demo) return { ...DEFAULTS, ...lsGet('ajustes') };
  const { data, error } = await sb.from('ajustes').select('datos').eq('id', 1).maybeSingle();
  if (error) throw error;
  return { ...DEFAULTS, ...(data?.datos || {}) };
}

export async function saveAjustes(datos) {
  if (demo) { lsSet('ajustes', datos); return; }
  const { error } = await sb.from('ajustes').upsert({ id: 1, datos });
  if (error) throw error;
}
