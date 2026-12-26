'use client';

// Public "corriger ma demande" form — reached via the token link an admin
// sends from the back-office's "Renvoyer pour correction" action on a
// stage-1 dossier (rejected, or a comment asked for a fix). Pre-filled
// from the dossier's existing data; submitting updates the SAME dossier
// (never creates a new one) and clears its "Dossier MAJ" flag.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  fetchCorrectionState,
  submitCorrection,
  DossierApiError,
  type CorrectionPrefill,
  type CorrectionTokenState,
} from '@/lib/dossiers-public-api';
import { EducBeninLogo } from '@/components/theme/EducBeninLogo';
import { SPECIALTIES } from '@/lib/specialties';
import { CountrySelect } from '@/components/forms/CountrySelect';
import { CountryPhoneInput } from '@/components/forms/CountryPhoneInput';
import { UploadHint } from '@/components/forms/UploadHint';
import { detectDefaultCountry } from '@/lib/countries';

type ViewState = 'loading' | 'ready' | 'submitted' | CorrectionTokenState;

const REASON_COPY: Record<
  'invalid' | 'expired' | 'already-submitted' | 'wrong-stage',
  { title: string; body: string }
> = {
  invalid: {
    title: 'Lien invalide',
    body: "Ce lien de correction n'est pas reconnu. Vérifiez le lien reçu par WhatsApp ou contactez notre équipe.",
  },
  expired: {
    title: 'Lien expiré',
    body: 'Ce lien de correction a expiré. Contactez notre équipe pour en recevoir un nouveau.',
  },
  'already-submitted': {
    title: 'Correction déjà envoyée',
    body: 'Votre correction a bien été reçue. Si une autre modification est nécessaire, contactez notre équipe pour recevoir un nouveau lien.',
  },
  'wrong-stage': {
    title: 'Étape non disponible',
    body: "Ce formulaire n'est plus disponible pour ce dossier — son traitement a avancé à une autre étape.",
  },
};

function BareHeader() {
  return (
    <div className="nav-bleed">
      <div className="p-nav pw" style={{ justifyContent: 'center' }}>
        <Link href="/" className="p-logo">
          <EducBeninLogo height={32} />
        </Link>
      </div>
    </div>
  );
}

function MessageScreen({ title, body }: { title: string; body: string }) {
  return (
    <div className="prod">
      <BareHeader />
      <div className="page-head pw">
        <div className="k">Correction de dossier</div>
        <h1>{title}</h1>
        <p>{body}</p>
      </div>
    </div>
  );
}

export function CorrectionForm({ token }: { token: string }) {
  const [view, setView] = useState<ViewState>('loading');
  const [reference, setReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [nationalite, setNationalite] = useState(detectDefaultCountry());
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [programme, setProgramme] = useState<Pick<
    CorrectionPrefill,
    'isDes' | 'categorieLabel' | 'filieres'
  > | null>(null);
  const [filiereId, setFiliereId] = useState<string | null>(null);
  const [toCorrect, setToCorrect] = useState<Pick<CorrectionPrefill, 'motif' | 'comments'>>({
    motif: null,
    comments: [],
  });
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await fetchCorrectionState(token);
      if (cancelled) return;
      if (result.valid) {
        setReference(result.reference);
        setNom(result.prefill.nom);
        setPrenom(result.prefill.prenom);
        setWhatsapp(result.prefill.whatsapp);
        if (result.prefill.nationalite) setNationalite(result.prefill.nationalite);
        setSelectedCodes(result.prefill.specialtyCodes);
        setProgramme(result.prefill);
        setToCorrect(result.prefill);
        setFiliereId(result.prefill.filiereId);
        setView('ready');
      } else {
        setView(result);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  function toggleChip(code: string) {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  }

  async function handleSubmit() {
    const isDes = programme?.isDes ?? true;
    const choiceMissing = isDes
      ? selectedCodes.length === 0
      : (programme?.filieres.length ?? 0) > 0 && !filiereId;
    if (!nom.trim() || !prenom.trim() || !whatsapp.trim() || choiceMissing) {
      setSubmitError(
        isDes
          ? 'Merci de renseigner tous les champs et de choisir au moins une spécialité.'
          : 'Merci de renseigner tous les champs et de choisir votre filière.',
      );
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('nom', nom.trim());
      form.append('prenom', prenom.trim());
      form.append('whatsapp', whatsapp.trim());
      form.append('nationalite', nationalite);
      if (isDes) for (const code of selectedCodes) form.append('specialtyCodes', code);
      else if (filiereId) form.append('filiereId', filiereId);
      if (file) form.append('pdf', file);

      await submitCorrection(token, form);
      setView('submitted');
    } catch (err) {
      setSubmitError(
        err instanceof DossierApiError && err.code === 'TOKEN_ALREADY_SUBMITTED'
          ? 'Votre correction a déjà été envoyée avec ce lien.'
          : err instanceof DossierApiError
            ? 'Votre correction n’a pas pu être envoyée. Merci de vérifier vos informations et de réessayer.'
            : 'Impossible de contacter le serveur. Vérifiez votre connexion et réessayez.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (view === 'loading') {
    return (
      <div className="prod" style={{ minHeight: '100vh' }}>
        <BareHeader />
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            padding: '80px 24px',
            color: 'var(--prod-ink-muted)',
            fontSize: 13.5,
          }}
        >
          Vérification du lien…
        </div>
      </div>
    );
  }

  if (view === 'submitted') {
    return (
      <div className="prod">
        <BareHeader />
        <div className="page-head pw">
          <div className="k">Correction de dossier</div>
          <h1>Correction bien reçue</h1>
          <p>Votre dossier {reference} a été mis à jour. Notre équipe reprend son traitement.</p>
        </div>
      </div>
    );
  }

  if (view !== 'ready' && 'reason' in view) {
    const copy = REASON_COPY[view.reason];
    return <MessageScreen title={copy.title} body={copy.body} />;
  }

  return (
    <div className="prod">
      <BareHeader />
      <div className="page-head pw">
        <div className="k">Correction de dossier</div>
        <h1>Corrigez votre demande</h1>
        <p>Dossier {reference} — vérifiez et corrigez vos informations, puis renvoyez-les.</p>
      </div>

      <div className="section pw">
        {(toCorrect.motif || toCorrect.comments.length > 0) && (
          <div className="callout warn" style={{ marginBottom: 20 }}>
            <span className="icn">⚠️</span>
            <div>
              <strong>Ce que notre équipe vous demande de corriger</strong>
              {toCorrect.motif && <p style={{ marginTop: 6 }}>{toCorrect.motif}</p>}
              {toCorrect.comments.map((c) => (
                <p key={c.id} style={{ marginTop: 6 }}>
                  {c.text}
                </p>
              ))}
            </div>
          </div>
        )}
        <div className="doc-card">
          <div className="field">
            <label>
              {programme?.isDes === false
                ? `Filière${programme.categorieLabel ? ` — ${programme.categorieLabel}` : ''}`
                : 'Spécialité(s)'}
            </label>
          </div>
          <div className="chipwrap">
            {programme?.isDes === false
              ? programme.filieres.map((f) => (
                  <div
                    key={f.id}
                    className={`chip${filiereId === f.id ? ' sel' : ''}`}
                    onClick={() => setFiliereId(f.id)}
                  >
                    {f.nom}
                  </div>
                ))
              : SPECIALTIES.map((s) => (
                  <div
                    key={s.code}
                    className={`chip${selectedCodes.includes(s.code) ? ' sel' : ''}`}
                    onClick={() => toggleChip(s.code)}
                  >
                    {s.name}
                  </div>
                ))}
          </div>

          <div className="row2" style={{ marginTop: 16 }}>
            <div className="field">
              <label>Nom</label>
              <input value={nom} onChange={(e) => setNom(e.target.value)} />
            </div>
            <div className="field">
              <label>Prénom</label>
              <input value={prenom} onChange={(e) => setPrenom(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label>Nationalité</label>
            <CountrySelect value={nationalite} onChange={setNationalite} />
          </div>
          <div className="field">
            <label>Numéro WhatsApp</label>
            <CountryPhoneInput value={whatsapp} onChange={setWhatsapp} />
          </div>

          <div className="field">
            <label>Remplacer le dossier PDF (optionnel)</label>
            <UploadHint maxMb={5} />
            <label className="dropzone" style={{ display: 'block', cursor: 'pointer' }}>
              {file ? file.name : 'Laissez vide pour garder le fichier déjà transmis'}
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                hidden
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        </div>

        {submitError && (
          <p className="err-msg" style={{ marginTop: 12 }}>
            {submitError}
          </p>
        )}

        <button
          type="button"
          className={`btn btn-primary btn-block${submitting ? ' is-disabled' : ''}`}
          disabled={submitting}
          style={{ marginTop: 16 }}
          onClick={handleSubmit}
        >
          {submitting ? 'Envoi en cours…' : 'Renvoyer ma demande corrigée'}
        </button>
      </div>
    </div>
  );
}
