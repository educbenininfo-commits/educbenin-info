'use client';

// Public "corriger ma demande" form — reached via the token link an admin
// sends from the back-office's "Renvoyer pour correction" action on a
// stage-1 dossier (rejected, or a comment asked for a fix). Pre-filled
// from the dossier's existing data; submitting updates the SAME dossier
// (never creates a new one) and clears its "Dossier MAJ" flag.
import { useEffect, useState } from 'react';
import { isValidPhoneNumber } from 'libphonenumber-js';
import { Check, Send } from 'lucide-react';
import {
  fetchCorrectionState,
  submitCorrection,
  type CorrectionPrefill,
  type CorrectionTokenState,
} from '@/lib/dossiers-public-api';
import { TokenMessage, TokenPage } from '@/components/public/TokenPage';
import { Notice } from '@/components/ui/Notice';
import { PrivacyNote } from '@/components/public/PrivacyNote';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { PdfField } from '@/components/forms/PdfField';
import { sendErrorMessage } from '@/lib/demande-messages';
import { SPECIALTIES } from '@/lib/specialties';
import { CountrySelect } from '@/components/forms/CountrySelect';
import { CountryPhoneInput } from '@/components/forms/CountryPhoneInput';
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

export function CorrectionForm({ token }: { token: string }) {
  const [view, setView] = useState<ViewState>('loading');
  const [reference, setReference] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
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
  const [photos, setPhotos] = useState<Blob[]>([]);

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
    const missing: Record<string, string> = {};
    if (!nom.trim()) missing.nom = 'Écrivez votre nom.';
    if (!prenom.trim()) missing.prenom = 'Écrivez votre prénom.';
    if (!nationalite) missing.nationalite = 'Choisissez votre nationalité.';
    if (!isValidPhoneNumber(whatsapp.trim()))
      missing.whatsapp = 'Ce numéro est incomplet. Vérifiez le pays et les chiffres.';
    if (isDes ? selectedCodes.length === 0 : (programme?.filieres.length ?? 0) > 0 && !filiereId)
      missing.choix = isDes ? 'Choisissez au moins une spécialité.' : 'Choisissez votre filière.';
    setErrors(missing);
    if (Object.keys(missing).length > 0) {
      requestAnimationFrame(() =>
        document.querySelector('.wz .err-msg')?.scrollIntoView({ block: 'center' }),
      );
      return;
    }
    setSubmitError(null);
    setProgress(0);
    try {
      const form = new FormData();
      form.append('nom', nom.trim());
      form.append('prenom', prenom.trim());
      form.append('whatsapp', whatsapp.trim());
      form.append('nationalite', nationalite);
      if (isDes) for (const code of selectedCodes) form.append('specialtyCodes', code);
      else if (filiereId) form.append('filiereId', filiereId);
      if (file) form.append('pdf', file);

      await submitCorrection(token, form, setProgress);
      setView('submitted');
    } catch (err) {
      setSubmitError(sendErrorMessage(err));
    } finally {
      setProgress(null);
    }
  }

  if (view === 'loading') return <TokenMessage kind="wait" title="Ouverture de votre dossier…" />;

  if (view === 'submitted')
    return (
      <TokenMessage kind="ok" title="Correction bien reçue">
        <p>
          Votre dossier {reference} est à jour. Notre équipe reprend son traitement et vous écrira
          sur WhatsApp.
        </p>
      </TokenMessage>
    );

  if (view !== 'ready' && 'reason' in view) {
    const copy = REASON_COPY[view.reason];
    return (
      <TokenMessage kind="off" title={copy.title}>
        <p>{copy.body}</p>
      </TokenMessage>
    );
  }

  const isDes = programme?.isDes ?? true;
  const choices = isDes
    ? SPECIALTIES.map((s) => ({ id: s.code, label: s.name, on: selectedCodes.includes(s.code) }))
    : (programme?.filieres ?? []).map((f) => ({
        id: f.id,
        label: f.nom,
        on: filiereId === f.id,
      }));
  const err = (key: string) =>
    errors[key] && (
      <span className="err-msg" id={`cor-${key}-err`}>
        {errors[key]}
      </span>
    );
  const invalid = (key: string) =>
    errors[key]
      ? { className: 'err', 'aria-invalid': true, 'aria-describedby': `cor-${key}-err` }
      : {};

  return (
    <TokenPage>
      <div className="page-head pw">
        <div className="k">Dossier {reference}</div>
        <h1>Corrigez votre dossier</h1>
        <p>Vos réponses sont déjà là. Changez seulement ce qui est demandé.</p>
      </div>

      <div
        className="section pw wz"
        onChange={(e) => {
          // A field being corrected is no longer shown in red.
          const key = (e.target as HTMLElement).id.replace('cor-', '');
          if (key in errors) setErrors(({ [key]: _done, ...rest }) => rest);
        }}
      >
        {(toCorrect.motif || toCorrect.comments.length > 0) && (
          <Notice tone="warn">
            <strong>Ce que nous vous demandons de corriger</strong>
            {toCorrect.motif && <p>{toCorrect.motif}</p>}
            {toCorrect.comments.map((c) => (
              <p key={c.id}>{c.text}</p>
            ))}
          </Notice>
        )}

        <section className="panel">
          <h2>Votre PDF</h2>
          <p className="hint">
            Ajoutez un nouveau PDF seulement si vos pièces changent. Il remplacera l&rsquo;ancien,
            et doit donc contenir toutes vos pièces.
          </p>
          <PdfField
            file={file}
            onFile={setFile}
            photos={photos}
            onPhotos={setPhotos}
            emptyLabel="Votre PDF actuel est conservé"
          />
        </section>

        <section className="panel">
          <h2>Vos informations</h2>
          <div className="row2">
            <div className="field">
              <label htmlFor="cor-nom">Nom</label>
              <input
                id="cor-nom"
                autoComplete="family-name"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                {...invalid('nom')}
              />
              {err('nom')}
            </div>
            <div className="field">
              <label htmlFor="cor-prenom">Prénom</label>
              <input
                id="cor-prenom"
                autoComplete="given-name"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                {...invalid('prenom')}
              />
              {err('prenom')}
            </div>
          </div>
          <div className="field">
            <label htmlFor="cor-nat">Nationalité</label>
            <CountrySelect id="cor-nat" value={nationalite} onChange={setNationalite} />
            {err('nationalite')}
          </div>
          <div className="field">
            <label htmlFor="cor-wa">Numéro WhatsApp</label>
            <CountryPhoneInput
              id="cor-wa"
              error={Boolean(errors.whatsapp)}
              value={whatsapp}
              onChange={setWhatsapp}
            />
            {err('whatsapp')}
          </div>
        </section>

        {choices.length > 0 && (
          <section className="panel">
            <h2>{isDes ? 'Vos spécialités' : 'Votre filière'}</h2>
            {err('choix')}
            <div
              className="chipwrap"
              role={isDes ? 'group' : 'radiogroup'}
              aria-label={isDes ? 'Vos spécialités' : 'Votre filière'}
            >
              {choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role={isDes ? undefined : 'radio'}
                  aria-checked={isDes ? undefined : c.on}
                  aria-pressed={isDes ? c.on : undefined}
                  className={`chip${c.on ? ' sel' : ''}`}
                  onClick={() => {
                    if (isDes) toggleChip(c.id);
                    else setFiliereId(c.id);
                    setErrors(({ choix: _done, ...rest }) => rest);
                  }}
                >
                  {c.on && <Check size={14} aria-hidden="true" />} {c.label}
                </button>
              ))}
            </div>
          </section>
        )}

        <PrivacyNote purpose="traiter et suivre votre dossier" />
        {submitError && <Notice tone="error">{submitError}</Notice>}
        {progress !== null ? (
          <div className="panel" role="status">
            <strong>Envoi en cours, {progress} %</strong>
            <ProgressBar value={progress} label="Envoi de la correction" />
            <p className="hint">Gardez cette page ouverte jusqu&rsquo;à la fin.</p>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => void handleSubmit()}
          >
            <Send size={17} /> Envoyer ma correction
          </button>
        )}
      </div>
    </TokenPage>
  );
}
