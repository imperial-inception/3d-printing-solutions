import fs from 'node:fs';
import path from 'node:path';
import type {
  FileOrderRecord,
  IdeaBriefRecord,
  OrderStatus,
  StudioSubmission,
} from '../shared/studioConfig.js';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

interface StoreData {
  counter: number;
  submissions: StudioSubmission[];
}

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function readStore(): StoreData {
  ensureDirectories();
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = { counter: 0, submissions: [] };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    return {
      counter: typeof parsed.counter === 'number' ? parsed.counter : 0,
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    };
  } catch {
    return { counter: 0, submissions: [] };
  }
}

function writeStore(data: StoreData) {
  ensureDirectories();
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

export function generateOrderId(prefix: '3DP' | 'CAD'): string {
  const store = readStore();
  store.counter += 1;
  writeStore(store);
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${String(store.counter).padStart(3, '0')}`;
}

export function listSubmissions(): StudioSubmission[] {
  const store = readStore();
  return [...store.submissions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function getSubmission(id: string): StudioSubmission | undefined {
  return readStore().submissions.find((item) => item.id === id);
}

export function addFileOrder(
  payload: Omit<FileOrderRecord, 'id' | 'kind' | 'createdAt' | 'status'>
): FileOrderRecord {
  const store = readStore();
  store.counter += 1;
  const year = new Date().getFullYear();
  const record: FileOrderRecord = {
    ...payload,
    id: `3DP-${year}-${String(store.counter).padStart(3, '0')}`,
    kind: 'file_order',
    createdAt: new Date().toISOString(),
    status: 'new',
  };
  store.submissions.unshift(record);
  writeStore(store);
  return record;
}

export function addIdeaBrief(
  payload: Omit<IdeaBriefRecord, 'id' | 'kind' | 'createdAt' | 'status'>
): IdeaBriefRecord {
  const store = readStore();
  store.counter += 1;
  const year = new Date().getFullYear();
  const record: IdeaBriefRecord = {
    ...payload,
    id: `CAD-${year}-${String(store.counter).padStart(3, '0')}`,
    kind: 'idea_brief',
    createdAt: new Date().toISOString(),
    status: 'new',
  };
  store.submissions.unshift(record);
  writeStore(store);
  return record;
}

export function updateSubmission(
  id: string,
  patch: {
    status?: OrderStatus;
    finalQuoteInr?: number | null;
    ownerNotes?: string;
    telegramSent?: boolean;
  }
): StudioSubmission | null {
  const store = readStore();
  const idx = store.submissions.findIndex((s) => s.id === id);
  if (idx === -1) return null;

  const current = store.submissions[idx];
  const updated: StudioSubmission = {
    ...current,
    ...(patch.status ? { status: patch.status } : {}),
    ...(patch.finalQuoteInr !== undefined
      ? { finalQuoteInr: patch.finalQuoteInr === null ? undefined : patch.finalQuoteInr }
      : {}),
    ...(patch.ownerNotes !== undefined ? { ownerNotes: patch.ownerNotes } : {}),
    ...(patch.telegramSent !== undefined ? { telegramSent: patch.telegramSent } : {}),
  };

  store.submissions[idx] = updated;
  writeStore(store);
  return updated;
}

export function deleteSubmission(id: string): boolean {
  const store = readStore();
  const prevLen = store.submissions.length;
  store.submissions = store.submissions.filter((s) => s.id !== id);
  if (store.submissions.length === prevLen) return false;
  writeStore(store);
  return true;
}
