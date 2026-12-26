// The unfinished demande, kept on the candidate's phone only (IndexedDB, which
// can hold the PDF and the photos). Consents are never kept.
export const DRAFT_DAYS = 30;

export interface DemandeDraft {
  step: number;
  choices: string[];
  nom: string;
  prenom: string;
  nationalite: string;
  whatsapp: string;
  file: File | null;
  photos: Blob[];
  ticked: number[];
  savedAt: number;
}

export const EMPTY_DRAFT: DemandeDraft = {
  step: 0,
  choices: [],
  nom: '',
  prenom: '',
  nationalite: '',
  whatsapp: '',
  file: null,
  photos: [],
  ticked: [],
  savedAt: 0,
};

export function readDraft(raw: unknown, now = Date.now()): DemandeDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const savedAt = (raw as { savedAt?: unknown }).savedAt;
  if (typeof savedAt !== 'number' || now - savedAt > DRAFT_DAYS * 86_400_000) return null;
  return { ...EMPTY_DRAFT, ...(raw as Partial<DemandeDraft>) };
}

export function hasContent(d: DemandeDraft): boolean {
  return Boolean(d.choices.length || d.nom || d.prenom || d.whatsapp || d.file || d.photos.length);
}

const STORE = 'demandes';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('educbenin-brouillons', 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function loadDraft(key: string): Promise<DemandeDraft | null> {
  try {
    const raw = await run<unknown>('readonly', (s) => s.get(key));
    const draft = readDraft(raw);
    if (raw && !draft) await clearDraft(key);
    return draft;
  } catch {
    return null;
  }
}

/** False when the phone refuses to keep it (private browsing, no space left). */
export async function saveDraft(key: string, draft: DemandeDraft): Promise<boolean> {
  try {
    await run('readwrite', (s) => s.put(draft, key));
    return true;
  } catch {
    return false;
  }
}

export async function clearDraft(key: string): Promise<void> {
  try {
    await run('readwrite', (s) => s.delete(key));
  } catch {
    /* nothing kept, nothing to delete */
  }
}
