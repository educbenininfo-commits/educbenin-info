// frontend/src/lib/dossiers-public-api.ts
import { API_URL } from './constants';
import type { AuthForm } from './dossiers-data';
import type { AuthStatus } from './tracking-steps';

export class DossierApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = 'DossierApiError';
  }
}

// A send is given up only after a minute without any movement: on a slow
// network 4 MB can take several minutes, and must be allowed to.
const STALL_MS = 60_000;

/** XMLHttpRequest rather than fetch: the only way to show real upload progress. */
function postForm<T>(path: string, form: FormData, onProgress?: (pct: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let stall: ReturnType<typeof setTimeout>;
    const alive = () => {
      clearTimeout(stall);
      stall = setTimeout(() => xhr.abort(), STALL_MS);
    };
    xhr.open('POST', `${API_URL}${path}`);
    xhr.upload.onprogress = (e) => {
      alive();
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onabort = () => {
      clearTimeout(stall);
      reject(new DossierApiError(0, 'TIMEOUT', 'La requête a expiré.'));
    };
    xhr.onerror = () => {
      clearTimeout(stall);
      reject(new TypeError('Network error'));
    };
    xhr.onload = () => {
      clearTimeout(stall);
      let body: Record<string, unknown> | null = null;
      try {
        body = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        /* the host answers some refusals with a plain page */
      }
      if (xhr.status >= 200 && xhr.status < 300 && body) return resolve(body as T);
      const code = typeof body?.error === 'string' ? body.error : '';
      const message = typeof body?.message === 'string' ? body.message : `Erreur ${xhr.status}`;
      reject(new DossierApiError(xhr.status, code, message));
    };
    alive();
    xhr.send(form);
  });
}

export async function createDossier(
  form: FormData,
  onProgress?: (pct: number) => void,
): Promise<{ reference: string }> {
  return postForm('/api/dossiers', form, onProgress);
}

export interface PublicComment {
  id: string;
  text: string;
  createdAt: string;
}

export interface LookupResult {
  reference: string;
  stage: number;
  motifRejet: string | null;
  ficheUploaded: boolean;
  recepisseUrl: string | null;
  ecoleNom: string | null;
  authStatus: AuthStatus;
  receivedAt: string;
  stageChangedAt: string;
  /** Set while the team waits for a correction from the candidate. */
  correctionRequestedAt: string | null;
  programme: string | null;
  comments: PublicComment[];
}

export async function lookupDossier(
  reference: string,
  whatsapp: string,
): Promise<{ ok: true; data: LookupResult } | { ok: false; status: number }> {
  const qs = new URLSearchParams({ reference, whatsapp }).toString();
  const res = await fetch(`${API_URL}/api/dossiers/lookup?${qs}`);
  if (!res.ok) return { ok: false, status: res.status };
  const data = (await res.json()) as LookupResult;
  return { ok: true, data };
}

export async function uploadFiche(
  form: FormData,
  onProgress?: (pct: number) => void,
): Promise<{ ok: true }> {
  return postForm('/api/dossiers/lookup/fiche', form, onProgress);
}

export type AuthTokenState =
  | { valid: true; reference: string; authFormData: AuthForm | null; secondDiploma: string | null }
  | { valid: false; reason: 'invalid' | 'expired' | 'already-submitted' | 'wrong-stage' };

export async function fetchAuthFormState(token: string): Promise<AuthTokenState> {
  const res = await fetch(`${API_URL}/api/dossiers/auth-form/${encodeURIComponent(token)}`);
  return res.json() as Promise<AuthTokenState>;
}

export async function submitAuthForm(
  token: string,
  form: FormData,
  onProgress?: (pct: number) => void,
): Promise<{ ok: true }> {
  return postForm(`/api/dossiers/auth-form/${encodeURIComponent(token)}`, form, onProgress);
}

export interface CorrectionPrefill {
  nom: string;
  prenom: string;
  whatsapp: string;
  nationalite: string | null;
  specialtyCodes: string[];
  isDes: boolean;
  categorieLabel: string | null;
  filiereId: string | null;
  filieres: { id: string; nom: string }[];
  motif: string | null;
  comments: { id: string; text: string }[];
}

export type CorrectionTokenState =
  | { valid: true; reference: string; prefill: CorrectionPrefill }
  | { valid: false; reason: 'invalid' | 'expired' | 'already-submitted' | 'wrong-stage' };

export async function fetchCorrectionState(token: string): Promise<CorrectionTokenState> {
  const res = await fetch(`${API_URL}/api/dossiers/correction/${encodeURIComponent(token)}`);
  return res.json() as Promise<CorrectionTokenState>;
}

export async function submitCorrection(
  token: string,
  form: FormData,
  onProgress?: (pct: number) => void,
): Promise<{ ok: true }> {
  return postForm(`/api/dossiers/correction/${encodeURIComponent(token)}`, form, onProgress);
}
