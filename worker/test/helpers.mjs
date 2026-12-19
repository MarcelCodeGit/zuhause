// Test-Helfer: eine kleine Nachbildung des Supabase-Clients und von fetch()
import { readFileSync } from 'node:fs';

export function fixture(name) {
  return JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
}

export function fakeFetch(handler) {
  const calls = [];
  const impl = async (url) => {
    const u = new URL(url);
    calls.push(Object.fromEntries(u.searchParams));
    const { status = 200, body } = await handler(Object.fromEntries(u.searchParams));
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => (typeof body === 'string' ? JSON.parse(body) : structuredClone(body)),
    };
  };
  impl.calls = calls;
  return impl;
}

export function fakeDb(tables = {}) {
  const calls = [];
  function from(table) {
    let op = 'select';
    let payload = null;
    const filters = [];
    let order = null;
    let limit = null;
    let conflict = ['id'];
    const api = {
      select() { return api; },
      insert(p) { op = 'insert'; payload = p; return api; },
      update(p) { op = 'update'; payload = p; return api; },
      upsert(p, { onConflict = 'id' } = {}) { op = 'upsert'; payload = p; conflict = onConflict.split(','); return api; },
      delete() { op = 'delete'; return api; },
      eq(k, v) { filters.push((r) => r[k] === v); return api; },
      lte(k, v) { filters.push((r) => r[k] <= v); return api; },
      gte(k, v) { filters.push((r) => r[k] >= v); return api; },
      order(k, { ascending = true } = {}) { order = [k, ascending]; return api; },
      limit(n) { limit = n; return api; },
      then(resolve, reject) {
        try { resolve(exec()); } catch (e) { reject(e); }
      },
    };
    function exec() {
      tables[table] ||= [];
      const list = tables[table];
      calls.push({ table, op, payload });
      if (op === 'insert') {
        for (const r of [].concat(payload)) list.push(structuredClone(r));
        return { data: null, error: null };
      }
      if (op === 'upsert') {
        for (const r of [].concat(payload)) {
          const hit = list.find((x) => conflict.every((k) => x[k] === r[k]));
          if (hit) Object.assign(hit, structuredClone(r)); else list.push(structuredClone(r));
        }
        return { data: null, error: null };
      }
      const match = list.filter((r) => filters.every((f) => f(r)));
      if (op === 'update') {
        for (const r of match) Object.assign(r, structuredClone(payload));
        return { data: null, error: null };
      }
      if (op === 'delete') {
        tables[table] = list.filter((r) => !match.includes(r));
        return { data: null, error: null };
      }
      let out = [...match];
      if (order) {
        const [k, asc] = order;
        out.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1));
      }
      if (limit) out = out.slice(0, limit);
      return { data: structuredClone(out), error: null };
    }
    return api;
  }
  async function rpc(name, args) {
    calls.push({ rpc: name, args });
    if (name !== 'bump_api_usage') return { data: null, error: { message: `unknown rpc ${name}` } };
    tables.api_usage ||= [];
    let row = tables.api_usage.find((r) => r.month === args.p_month);
    if (!row) { row = { month: args.p_month, searches: 0 }; tables.api_usage.push(row); }
    row.searches += args.p_n;
    return { data: row.searches, error: null };
  }
  return { from, rpc, calls, tables };
}

export const ENV = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_test',
  SERPAPI_KEY: 'serp_test',
  VAPID_PUBLIC_KEY: 'pub',
  VAPID_PRIVATE_KEY: 'priv',
  APP_URL: 'https://max.github.io/zuhause/',
};
