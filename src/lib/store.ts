import { openPgStore, type AsyncQueueStore } from "./pgStore";
import { closeAllStores as closeSqliteStores, openQueueStore as openSqliteStore } from "./sqliteStore";

const g = globalThis as unknown as { __opsAsyncStores?: Map<string, AsyncQueueStore> };

function wrapSqlite(dbPath?: string): AsyncQueueStore {
  const s = openSqliteStore(dbPath);
  return {
    readBoard: async () => s.readBoard(),
    addRequest: async (input) => s.addRequest(input),
    runAssignment: async () => s.runAssignment(),
    close: async () => s.close(),
  };
}

export function getQueueStore(): AsyncQueueStore {
  if (!g.__opsAsyncStores) {
    g.__opsAsyncStores = new Map();
  }

  if (process.env.OPS_DB_PATH) {
    const key = `sqlite:${process.env.OPS_DB_PATH}`;
    let store = g.__opsAsyncStores.get(key);
    if (!store) {
      store = wrapSqlite(process.env.OPS_DB_PATH);
      g.__opsAsyncStores.set(key, store);
    }
    return store;
  }

  if (process.env.DATABASE_URL) {
    const key = `pg:${process.env.DATABASE_URL}`;
    let store = g.__opsAsyncStores.get(key);
    if (!store) {
      store = openPgStore(process.env.DATABASE_URL);
      g.__opsAsyncStores.set(key, store);
    }
    return store;
  }

  let fallback = g.__opsAsyncStores.get("sqlite:__default__");
  if (!fallback) {
    fallback = wrapSqlite();
    g.__opsAsyncStores.set("sqlite:__default__", fallback);
  }
  return fallback;
}

export async function closeAllAsyncStores(): Promise<void> {
  closeSqliteStores();
  if (!g.__opsAsyncStores) return;
  for (const store of g.__opsAsyncStores.values()) {
    await store.close();
  }
  g.__opsAsyncStores.clear();
}
