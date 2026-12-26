'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { isValidPhoneNumber } from 'libphonenumber-js';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  LockKeyhole,
  Search,
  Send,
  Smartphone,
} from 'lucide-react';
import { DemandeConfirmation } from '@/components/public/DemandeConfirmation';
import { CountryPhoneInput } from '@/components/forms/CountryPhoneInput';
import { PrivacyNote } from '@/components/public/PrivacyNote';
import { CountrySelect } from '@/components/forms/CountrySelect';
import { PdfField } from '@/components/forms/PdfField';
import { Notice } from '@/components/ui/Notice';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { findCountry } from '@/lib/countries';
import {
  EMPTY_DRAFT,
  clearDraft,
  hasContent,
  loadDraft,
  saveDraft,
  type DemandeDraft,
} from '@/lib/demande-draft';
import { sendErrorMessage } from '@/lib/demande-messages';
import { dossierPrice } from '@/lib/dossier-pricing';
import { createDossier } from '@/lib/dossiers-public-api';
import { fmtF2 } from '@/lib/format';
import { checkPdf, formatBytes } from '@/lib/upload-limits';

// The one demande form of the site, for every category: « Avant de commencer »
// (`children`), then choice → informations → pieces → review. Everything typed
// stays on the phone until « Envoyer ma demande ».

export interface Choice {
  id: string;
  label: string;
}

type StepId = 'choix' | 'infos' | 'pieces' | 'relire';
type Errors = Partial<Record<'choix' | 'nom' | 'prenom' | 'nationalite' | 'whatsapp', string>> & {
  file?: string;
  consents?: string;
};

const STEP_TITLES: Record<StepId, { title: string; next: string }> = {
  choix: { title: 'Votre choix', next: 'vos informations' },
  infos: { title: 'Vos informations', next: 'vos pièces' },
  pieces: { title: 'Ajoutez votre dossier', next: 'relire et envoyer' },
  relire: { title: 'Relisez votre dossier', next: '' },
};

const heure = (t: number) =>
  new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const jour = (t: number) =>
  new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export function DemandeWizard({
  categorieId,
  choices,
  multiple = false,
  choiceNoun,
  pieces,
  duration,
  tarifDepart,
  supplement = null,
  independenceSuffix,
  children,
}: {
  /** null = the D.E.S. specialties, sent as codes. */
  categorieId: string | null;
  choices: Choice[];
  multiple?: boolean;
  choiceNoun: { one: string; many: string };
  pieces: string[];
  duration: string;
  tarifDepart: number | null;
  supplement?: number | null;
  independenceSuffix: string;
  children: ReactNode;
}) {
  const onlyChoice = choices.length === 1 ? choices[0]!.id : null;
  const steps: StepId[] =
    choices.length <= 1 ? ['infos', 'pieces', 'relire'] : ['choix', 'infos', 'pieces', 'relire'];
  const draftKey = categorieId ?? 'des';

  const [started, setStarted] = useState(false);
  const [draft, setDraft] = useState<DemandeDraft>(EMPTY_DRAFT);
  const [found, setFound] = useState<number | null>(null);
  const [kept, setKept] = useState<number | 'failed' | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [query, setQuery] = useState('');
  const [consents, setConsents] = useState([false, false, false]);
  const [progress, setProgress] = useState<number | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [erasing, setErasing] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  const step = steps[Math.min(draft.step, steps.length - 1)]!;
  const index = steps.indexOf(step);
  const selected = onlyChoice ? [onlyChoice] : draft.choices;
  const labels = selected.map((id) => choices.find((c) => c.id === id)?.label ?? id);
  const price =
    tarifDepart == null
      ? null
      : dossierPrice(tarifDepart, supplement, Math.max(1, selected.length));
  const missingPieces = pieces.filter((_, i) => !draft.ticked.includes(i));
  const sending = progress !== null;

  useEffect(() => {
    let cancelled = false;
    void loadDraft(draftKey).then((d) => {
      if (cancelled) return;
      if (d) {
        // A choice may have been removed from the site since.
        setDraft({ ...d, choices: d.choices.filter((id) => choices.some((c) => c.id === id)) });
        setFound(d.savedAt);
      }
      loaded.current = true;
    });
    return () => {
      cancelled = true;
    };
    // Once per category: `choices` is a new array at every render of the page.
  }, [draftKey]);

  useEffect(() => {
    if (!loaded.current || !started || reference || !hasContent(draft)) return;
    const timer = setTimeout(() => {
      const savedAt = Date.now();
      void saveDraft(draftKey, { ...draft, savedAt }).then((ok) =>
        setKept(ok ? savedAt : 'failed'),
      );
    }, 350);
    return () => clearTimeout(timer);
  }, [draft, started, reference, draftKey]);

  function update(patch: Partial<DemandeDraft>, clears?: keyof Errors) {
    setDraft((d) => ({ ...d, ...patch }));
    if (clears)
      setErrors((prev) => {
        const next = { ...prev };
        delete next[clears];
        return next;
      });
  }

  function toTop() {
    requestAnimationFrame(() => {
      top.current?.scrollIntoView({ block: 'start' });
      top.current?.querySelector('h2')?.focus({ preventScroll: true });
    });
  }

  function goTo(id: StepId) {
    update({ step: steps.indexOf(id) });
    setErrors({});
    toTop();
  }

  async function problems(id: StepId): Promise<Errors> {
    if (id === 'choix')
      return selected.length ? {} : { choix: `Choisissez ${choiceNoun.one} pour continuer.` };
    if (id === 'infos') {
      const e: Errors = {};
      if (!draft.nom.trim()) e.nom = 'Écrivez votre nom.';
      if (!draft.prenom.trim()) e.prenom = 'Écrivez votre prénom.';
      if (!draft.nationalite) e.nationalite = 'Choisissez votre nationalité.';
      if (!isValidPhoneNumber(draft.whatsapp.trim()))
        e.whatsapp = 'Ce numéro est incomplet. Vérifiez le pays et les chiffres.';
      return e;
    }
    if (id === 'pieces') {
      if (!draft.file)
        return {
          file: draft.photos.length
            ? 'Vos photos sont là : touchez « Créer mon PDF » pour les réunir.'
            : 'Ajoutez votre PDF, ou photographiez vos pièces.',
        };
      const bad = await checkPdf(draft.file).catch(
        () => 'Ce fichier n’est plus lisible sur votre appareil. Ajoutez-le à nouveau.',
      );
      return bad ? { file: bad } : {};
    }
    return consents.every(Boolean) ? {} : { consents: 'Cochez les 3 cases pour envoyer.' };
  }

  async function check(id: StepId): Promise<boolean> {
    const found = await problems(id);
    setErrors(found);
    if (!Object.keys(found).length) return true;
    requestAnimationFrame(() => {
      const el = top.current?.querySelector<HTMLElement>('.err, .err-msg');
      el?.scrollIntoView({ block: 'center' });
      const field = el?.matches('input,select') ? el : el?.querySelector('input');
      (field as HTMLElement | null | undefined)?.focus({ preventScroll: true });
    });
    return false;
  }

  async function next() {
    if (await check(step)) goTo(steps[index + 1]!);
  }

  async function send() {
    if (sending) return;
    for (const id of steps) {
      if (id !== 'relire' && Object.keys(await problems(id)).length) {
        goTo(id);
        await check(id);
        return;
      }
    }
    if (!(await check('relire'))) return;
    setSendError(null);
    setProgress(0);
    try {
      const form = new FormData();
      form.append('nom', draft.nom.trim());
      form.append('prenom', draft.prenom.trim());
      form.append('nationalite', draft.nationalite);
      form.append('whatsapp', draft.whatsapp.trim());
      if (categorieId) {
        form.append('categorieId', categorieId);
        if (selected[0]) form.append('filiereId', selected[0]);
      } else for (const code of selected) form.append('specialtyCodes', code);
      // Three boxes for the four consents the server keeps.
      form.append('consent1', String(consents[0]));
      form.append('consent2', String(consents[1]));
      form.append('consent3', String(consents[2]));
      form.append('consent4', String(consents[2]));
      form.append('pdf', draft.file!);
      const res = await createDossier(form, setProgress);
      setReference(res.reference);
      void clearDraft(draftKey);
      toTop();
    } catch (err) {
      setSendError(sendErrorMessage(err));
    } finally {
      setProgress(null);
    }
  }

  async function erase() {
    await clearDraft(draftKey);
    setDraft(EMPTY_DRAFT);
    setFound(null);
    setKept(null);
    setErasing(false);
    setStarted(false);
  }

  if (reference)
    return (
      <div className="wz open pw" ref={top}>
        <DemandeConfirmation reference={reference} />
      </div>
    );

  if (!started)
    return (
      <>
        {children}
        <div className="wz pw wz-start">
          {found && (
            <Notice>
              Votre demande commencée le {jour(found)} à {heure(found)} est gardée sur cet appareil.
            </Notice>
          )}
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => {
              setStarted(true);
              toTop();
            }}
          >
            {found ? 'Reprendre ma demande' : 'Commencer ma demande'} <ArrowRight size={18} />
          </button>
          <p className="hint">
            <Clock size={15} aria-hidden="true" /> {steps.length} étapes, {duration} une fois vos
            pièces prêtes. Rien n’est envoyé avant votre accord.
          </p>
        </div>
      </>
    );

  const shownChoices = choices.filter((c) => plain(c.label).includes(plain(query.trim())));

  return (
    <div className="wz open pw" ref={top}>
      <div className="wz-head">
        <div className="wz-count">
          <strong>
            Étape {index + 1} sur {steps.length}
          </strong>
          {STEP_TITLES[step].next && (
            <span className="hint">Ensuite : {STEP_TITLES[step].next}</span>
          )}
        </div>
        <ProgressBar
          value={Math.round(((index + 1) / steps.length) * 100)}
          label="Avancement de la demande"
        />
      </div>
      <h2 tabIndex={-1}>{STEP_TITLES[step].title}</h2>

      {step === 'choix' && (
        <fieldset className="panel">
          <legend className="sr-only">Votre choix</legend>
          <p className="t2">
            {multiple
              ? `Choisissez ${choiceNoun.one}, ou plusieurs.`
              : `Choisissez ${choiceNoun.one}.`}
          </p>
          {choices.length > 8 && (
            <div className="wz-search">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                aria-label={`Rechercher parmi les ${choiceNoun.many}`}
                placeholder="Rechercher"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          )}
          <div className={`pick-grid${errors.choix ? ' err' : ''}`}>
            {shownChoices.map((c) => (
              <label key={c.id} className={`pick${selected.includes(c.id) ? ' on' : ''}`}>
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name="choix"
                  checked={selected.includes(c.id)}
                  onChange={() =>
                    update(
                      {
                        choices: !multiple
                          ? [c.id]
                          : draft.choices.includes(c.id)
                            ? draft.choices.filter((x) => x !== c.id)
                            : [...draft.choices, c.id],
                      },
                      'choix',
                    )
                  }
                />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
          {shownChoices.length === 0 && (
            <p className="hint">Rien ne correspond à « {query} ». Essayez un autre mot.</p>
          )}
          {errors.choix && (
            <p className="err-msg" role="alert">
              {errors.choix}
            </p>
          )}
          {multiple && selected.length > 1 && (
            <Notice tone="warn">
              Plusieurs spécialités choisies : préparez une demande au Doyen et une lettre au
              Vice-Recteur <strong>pour chacune</strong>.
            </Notice>
          )}
          {multiple && price && selected.length > 0 && (
            <p className="wz-price" aria-live="polite">
              <span>
                {selected.length} spécialité{selected.length > 1 ? 's' : ''}
              </span>
              <strong>{fmtF2(price.total)}</strong>
            </p>
          )}
        </fieldset>
      )}

      {step === 'infos' && (
        <div className="panel">
          <div className="row2">
            {(
              [
                ['nom', 'Nom', 'family-name'],
                ['prenom', 'Prénom', 'given-name'],
              ] as const
            ).map(([key, label, auto]) => (
              <div className="field" key={key}>
                <label htmlFor={`wz-${key}`}>{label}</label>
                <input
                  id={`wz-${key}`}
                  autoComplete={auto}
                  value={draft[key]}
                  onChange={(e) => update({ [key]: e.target.value }, key)}
                  className={errors[key] ? 'err' : ''}
                  aria-invalid={Boolean(errors[key])}
                  aria-describedby={`wz-${key}-aide`}
                />
                <span id={`wz-${key}-aide`} className={errors[key] ? 'err-msg' : 'hint'}>
                  {errors[key] ?? 'Comme sur vos pièces.'}
                </span>
              </div>
            ))}
          </div>
          <div className="field">
            <label htmlFor="wz-nationalite">Nationalité</label>
            <CountrySelect
              id="wz-nationalite"
              value={draft.nationalite}
              onChange={(nationalite) => update({ nationalite }, 'nationalite')}
              error={Boolean(errors.nationalite)}
            />
            <span className={errors.nationalite ? 'err-msg' : 'hint'}>
              {errors.nationalite ?? 'Elle nous dit si votre diplôme doit être authentifié.'}
            </span>
          </div>
          <div className="field">
            <label htmlFor="wz-whatsapp">Numéro WhatsApp</label>
            <CountryPhoneInput
              id="wz-whatsapp"
              value={draft.whatsapp}
              onChange={(whatsapp) => update({ whatsapp }, 'whatsapp')}
              error={Boolean(errors.whatsapp)}
            />
            <span className={errors.whatsapp ? 'err-msg' : 'hint'}>
              {errors.whatsapp ??
                'Pour vous donner des nouvelles. Il vous servira aussi à suivre votre dossier.'}
            </span>
          </div>
        </div>
      )}

      {step === 'pieces' && (
        <>
          <p className="t2">Toutes vos pièces dans un seul PDF.</p>
          <section className="panel">
            <PdfField
              file={draft.file}
              onFile={(file) => update({ file }, 'file')}
              photos={draft.photos}
              onPhotos={(photos) => update({ photos }, 'file')}
              error={errors.file ?? null}
            />
          </section>
          {pieces.length > 0 && (
            <fieldset className="panel">
              <legend className="sr-only">Pièces présentes dans mon PDF</legend>
              <div className="panel-head">
                <h3>Tout est dedans ?</h3>
                <span className="pill accent">
                  {pieces.length - missingPieces.length} sur {pieces.length}
                </span>
              </div>
              <p className="hint">Cochez ce que contient votre PDF. C’est votre aide-mémoire.</p>
              {pieces.map((piece, i) => (
                <label key={i} className="tick">
                  <input
                    type="checkbox"
                    checked={draft.ticked.includes(i)}
                    onChange={() =>
                      update({
                        ticked: draft.ticked.includes(i)
                          ? draft.ticked.filter((x) => x !== i)
                          : [...draft.ticked, i],
                      })
                    }
                  />
                  <span>{piece}</span>
                </label>
              ))}
            </fieldset>
          )}
          <p className="hint with-icon">
            <LockKeyhole size={16} aria-hidden="true" /> Vos pièces servent seulement à votre
            dossier. Seule notre équipe peut les ouvrir.
          </p>
        </>
      )}

      {step === 'relire' && (
        <>
          <section className="panel recap">
            {steps[0] === 'choix' && (
              <RecapRow
                label={labels.length > 1 ? choiceNoun.many : 'Votre choix'}
                onEdit={() => goTo('choix')}
              >
                {labels.join(', ') || '—'}
              </RecapRow>
            )}
            {onlyChoice && <RecapRow label="Filière">{labels[0]}</RecapRow>}
            <RecapRow label="Vos informations" onEdit={() => goTo('infos')}>
              {draft.nom} {draft.prenom}
              <br />
              {findCountry(draft.nationalite)?.nameFr}
              <br />
              WhatsApp {draft.whatsapp}
            </RecapRow>
            <RecapRow label="Votre PDF" onEdit={() => goTo('pieces')}>
              {draft.file ? `${draft.file.name}, ${formatBytes(draft.file.size)}` : 'Manquant'}
            </RecapRow>
            {price && (
              <RecapRow label="Tarif de l’accompagnement">
                <strong>{fmtF2(price.total)}</strong>
                <span className="hint">Aucun paiement sur cette page.</span>
              </RecapRow>
            )}
          </section>
          {missingPieces.length > 0 && (
            <Notice tone="warn">
              <strong>
                {missingPieces.length} pièce{missingPieces.length > 1 ? 's' : ''} non cochée
                {missingPieces.length > 1 ? 's' : ''}
              </strong>{' '}
              à l’étape précédente. Vous pouvez envoyer quand même, mais un dossier incomplet prend
              plus de temps.
            </Notice>
          )}
          <PrivacyNote purpose="traiter et suivre votre dossier" />
          <fieldset className="panel">
            <legend className="sr-only">Votre accord</legend>
            {[
              <>
                J’accepte les{' '}
                <a href="/cgu-cgv" target="_blank" rel="noopener">
                  conditions générales
                </a>
                .
              </>,
              <>
                J’accepte que mes informations et mes pièces soient utilisées pour traiter mon
                dossier, selon la{' '}
                <a href="/confidentialite" target="_blank" rel="noopener">
                  politique de confidentialité
                </a>
                .
              </>,
              <>
                Je certifie que mes informations sont exactes et mes pièces authentiques. J’ai
                compris qu’Educ Bénin est indépendant de {independenceSuffix} et de l’UAC.
              </>,
            ].map((label, i) => (
              <label key={i} className="tick">
                <input
                  type="checkbox"
                  checked={consents[i]}
                  onChange={() => {
                    setConsents((c) => c.map((v, j) => (j === i ? !v : v)));
                    setErrors({});
                  }}
                />
                <span>{label}</span>
              </label>
            ))}
            {errors.consents && (
              <p className="err-msg" role="alert">
                {errors.consents}
              </p>
            )}
          </fieldset>
          {sendError && (
            <Notice tone="error">
              <strong>Votre demande n’est pas partie.</strong> {sendError}
              {kept !== 'failed' && ' Votre saisie est gardée.'}
            </Notice>
          )}
        </>
      )}

      <div className="wz-dock">
        {sending ? (
          <div role="status">
            <div className="wz-count">
              <strong>{progress < 100 ? 'Envoi en cours' : 'Enregistrement'}</strong>
              <span className="hint">{progress} %</span>
            </div>
            <ProgressBar value={progress} label="Envoi du dossier" />
            <p className="hint">Gardez cette page ouverte.</p>
          </div>
        ) : (
          <div className="wz-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                if (index === 0) setStarted(false);
                else goTo(steps[index - 1]!);
              }}
            >
              <ArrowLeft size={18} /> Retour
            </button>
            {step === 'relire' ? (
              <button type="button" className="btn btn-primary" onClick={() => void send()}>
                <Send size={17} /> {sendError ? 'Réessayer l’envoi' : 'Envoyer ma demande'}
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => void next()}>
                {step === 'pieces' ? 'Relire mon dossier' : 'Continuer'} <ArrowRight size={18} />
              </button>
            )}
          </div>
        )}
      </div>

      {!sending && (kept || found) && (
        <div className="wz-kept">
          {kept === 'failed' ? (
            <Notice tone="warn">
              Cet appareil ne garde pas votre brouillon (navigation privée ou mémoire pleine).
              Terminez sans fermer la page.
            </Notice>
          ) : erasing ? (
            <>
              <span className="hint">Effacer toute la saisie et les pièces ajoutées ?</span>
              <button type="button" className="btn btn-danger-outline" onClick={() => void erase()}>
                Oui, effacer
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setErasing(false)}>
                Non, garder
              </button>
            </>
          ) : (
            <>
              <span className="hint with-icon">
                <Smartphone size={16} aria-hidden="true" /> Brouillon gardé sur cet appareil à{' '}
                {heure(kept ?? found!)}
              </span>
              <button type="button" className="link-btn" onClick={() => setErasing(true)}>
                Effacer
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function RecapRow({
  label,
  onEdit,
  children,
}: {
  label: string;
  onEdit?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="recap-row">
      <Check size={18} aria-hidden="true" />
      <div className="grow">
        <div className="hint recap-label">{label}</div>
        <div>{children}</div>
      </div>
      {onEdit && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onEdit}>
          Modifier<span className="sr-only"> : {label}</span>
        </button>
      )}
    </div>
  );
}
