import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { AnalysisResult } from "../types/tapis";

interface TapisDB extends DBSchema {
  analyses: {
    key: string;
    value: AnalysisResult;
    indexes: { "by-created": number };
  };
  meta: {
    key: string;
    value: { key: string; value: boolean };
  };
}

const DB_NAME = "tapis-history-db";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<TapisDB>> | null = null;

function getDb(): Promise<IDBPDatabase<TapisDB>> {
  if (!dbPromise) {
    dbPromise = openDB<TapisDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("analyses")) {
          const store = db.createObjectStore("analyses", { keyPath: "id" });
          store.createIndex("by-created", "createdAt");
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      },
    });
  }
  return dbPromise;
}

export async function getAllHistory(): Promise<AnalysisResult[]> {
  const db = await getDb();
  const items = await db.getAllFromIndex("analyses", "by-created");
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveHistoryItem(item: AnalysisResult): Promise<void> {
  const db = await getDb();
  await db.put("analyses", item);
}

export async function deleteHistoryItem(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("analyses", id);
}

export async function clearAllHistory(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["analyses", "meta"], "readwrite");
  await tx.objectStore("analyses").clear();
  await tx.objectStore("meta").put({ key: "seeded-v1", value: true });
  await tx.done;
}
