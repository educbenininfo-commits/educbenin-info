'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  Hourglass,
  MessageCircle,
  PenLine,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';
import { lookupDossier, uploadFiche, type LookupResult } from '@/lib/dossiers-public-api';
import { CountryPhoneInput } from '@/components/forms/CountryPhoneInput';
import { PdfField } from '@/components/forms/PdfField';
import { Notice } from '@/components/ui/Notice';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatRelativeTime } from '@/lib/dossiers-data';
import { sendErrorMessage } from '@/lib/demande-messages';
import { trackingHeadline } from '@/lib/tracking-headline';
import { trackingSteps, type TrackingStep } from '@/lib/tracking-steps';
import { whatsappLink } from '@/lib/contact-display';
import { LAST_REFERENCE_KEY } from '@/lib/constants';

// Shows where the dossier stands and what to do next. Never the pieces, nor
// the correction link: a reference and a number are not enough to open those.

const CUO_URL = 'https://cuo.sigan-uac.bj';

const date = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

const STATE = {
  done: { label: 'Terminé', icon: Check },
  now: { label: 'En cours', icon: Clock },
  next: { label: 'À venir', icon: Hourglass },
  fix: { label: 'À corriger', icon: PenLine },
} as const;

function failure(status: number): string {
  if (status === 404 || status === 400)
    return 'Aucun dossier trouvé. Vérifiez la référence (elle commence par EB) et le numéro WhatsApp donné dans votre demande.';
  if (status === 429)
    return 'Trop de recherches depuis cette connexion. Réessayez dans une heure, ou écrivez-nous sur WhatsApp.';
  return 'Le suivi ne répond pas pour le moment. Réessayez dans quelques minutes.';
}

export function TrackingDemo({ contactWhatsapp }: { contactWhatsapp: string }) {
  const [reference, setReference] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  // Until the page has fully loaded, a tap would reload it and lose the entry.
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dossier, setDossier] = useState<LookupResult | null>(null);

  const [fiche, setFiche] = useState<File | null>(null);
  const [fichePhotos, setFichePhotos] = useState<Blob[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [ficheError, setFicheError] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setReady(true);
    try {
      const last = sessionStorage.getItem(LAST_REFERENCE_KEY);
      if (last) setReference((typed) => typed || last);
    } catch {
      /* storage blocked */
    }
  }, []);

  async function search(refreshing = false) {
    setError(null);
    if (!reference.trim() || !whatsapp.trim()) {
      setError('Écrivez votre référence et votre numéro WhatsApp.');
      return;
    }
    setLoading(true);
    try {
      const result = await lookupDossier(reference.trim(), whatsapp.trim());
      if (result.ok) {
        setDossier(result.data);
        if (!refreshing) requestAnimationFrame(() => title.current?.focus());
      } else {
        setError(failure(result.status));
      }
    } catch {
      setError('Pas de réponse. Vérifiez votre connexion, puis réessayez.');
    } finally {
      setLoading(false);
    }
  }

  async function sendFiche() {
    if (progress !== null || !dossier) return;
    if (!fiche) {
      setFicheError('Ajoutez d’abord votre fiche en PDF.');
      return;
    }
    setFicheError(null);
    setProgress(0);
    try {
      const form = new FormData();
      form.append('reference', reference.trim());
      form.append('whatsapp', whatsapp.trim());
      form.append('file', fiche);
      await uploadFiche(form, setProgress);
      setDossier({ ...dossier, ficheUploaded: true });
      setFiche(null);
    } catch (err) {
      setFicheError(sendErrorMessage(err));
    } finally {
      setProgress(null);
    }
  }

  if (!dossier)
    return (
      <form
        className="panel track"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <div className="row2">
          <div className="field">
            <label htmlFor="suivi-ref">Référence de dossier</label>
            <input
              id="suivi-ref"
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="EB-092026-001"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
            <span className="hint">Reçue à la fin de votre demande.</span>
          </div>
          <div className="field">
            <label htmlFor="suivi-wa">Numéro WhatsApp</label>
            <CountryPhoneInput id="suivi-wa" value={whatsapp} onChange={setWhatsapp} />
            <span className="hint">Celui donné dans votre demande.</span>
          </div>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" className="btn btn-primary btn-block" disabled={loading || !ready}>
          <Search size={17} />{' '}
          {!ready ? 'Chargement…' : loading ? 'Recherche en cours…' : 'Afficher mon dossier'}
        </button>
      </form>
    );

  const head = trackingHeadline(dossier);
  const rejected = dossier.stage === 0;
  const correcting =
    head.turn === 'candidat' && !rejected && Boolean(dossier.correctionRequestedAt);
  const ask = (message: string) => whatsappLink(contactWhatsapp, message);

  return (
    <div className="track">
      <section className="banner">
        <div className="track-top">
          <div className="cap-title">Dossier {dossier.reference}</div>
          <button
            type="button"
            className="btn-icon"
            aria-label="Actualiser"
            title="Actualiser"
            disabled={loading}
            onClick={() => void search(true)}
          >
            <RefreshCw className={loading ? 'spin' : undefined} />
          </button>
        </div>
        <h2 ref={title} tabIndex={-1}>
          {head.title}
        </h2>
        <p>
          {[dossier.programme, dossier.ecoleNom].filter(Boolean).join(', ')}
          {(dossier.programme || dossier.ecoleNom) && '. '}
          {head.text}
        </p>
      </section>

      {error && <Notice tone="error">{error}</Notice>}

      {rejected && (
        <section className="panel">
          <h3>Pourquoi</h3>
          <p className="t2">{dossier.motifRejet || 'Aucun motif n’a été indiqué.'}</p>
          <p className="hint">
            Écrivez-nous : nous vous dirons quoi reprendre et vous enverrons un lien de correction.
          </p>
          <a
            className="btn btn-primary btn-block"
            href={ask(`Bonjour, je souhaite corriger mon dossier ${dossier.reference}.`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={17} /> Corriger avec l’équipe sur WhatsApp
          </a>
        </section>
      )}

      {correcting && (
        <section className="panel">
          <h3>Ce que vous devez faire</h3>
          <p className="hint">Demandé le {date(dossier.correctionRequestedAt!)}</p>
          <p className="t2">
            Ouvrez le lien de correction que nous vous avons envoyé sur WhatsApp. Vos réponses y
            sont déjà : changez seulement ce qui est demandé.
          </p>
          <a
            className="btn btn-primary btn-block"
            href={ask(
              `Bonjour, je ne retrouve pas le lien de correction de mon dossier ${dossier.reference}.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={17} /> Je ne retrouve pas ce lien
          </a>
        </section>
      )}

      {dossier.stage === 3 && !dossier.ficheUploaded && (
        <section className="panel">
          <h3>1. Inscrivez-vous sur le portail officiel</h3>
          <a
            className="btn btn-outline btn-block"
            href={CUO_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={17} /> Ouvrir cuo.sigan-uac.bj
          </a>
          <h3>2. Envoyez-nous votre fiche d’inscription</h3>
          <PdfField
            file={fiche}
            onFile={(f) => {
              setFiche(f);
              setFicheError(null);
            }}
            photos={fichePhotos}
            onPhotos={setFichePhotos}
            error={ficheError}
            emptyLabel="Aucune fiche ajoutée"
          />
          {progress !== null ? (
            <div role="status">
              <p className="hint">Envoi en cours, {progress} %. Gardez cette page ouverte.</p>
              <ProgressBar value={progress} label="Envoi de la fiche" />
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => void sendFiche()}
            >
              <Upload size={17} /> Envoyer ma fiche
            </button>
          )}
        </section>
      )}

      {dossier.recepisseUrl && (
        <a
          className="btn btn-primary btn-block"
          href={dossier.recepisseUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Download size={17} /> Télécharger ma preuve de dépôt
        </a>
      )}

      {/* Always shown: a message on a rejected dossier must reach its candidate. */}
      {dossier.comments.length > 0 && (
        <section className="panel">
          <h3>Messages de l’équipe</h3>
          {dossier.comments.map((c) => (
            <div key={c.id} className="track-msg">
              <MessageCircle size={17} aria-hidden="true" />
              <div className="grow">
                {c.text}
                <div className="hint">{formatRelativeTime(c.createdAt)}</div>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="panel">
        <h3>Où en est mon dossier</h3>
        <ol className="tl">
          <Step
            state="done"
            title="Dossier reçu"
            when={date(dossier.receivedAt)}
            desc="Nous avons bien votre dossier."
          />
          {!rejected &&
            trackingSteps(dossier).map((s: TrackingStep) => (
              <Step
                key={s.n}
                state={s.state === 'now' && correcting ? 'fix' : s.state}
                title={s.title}
                when={
                  s.n === dossier.stage
                    ? `${dossier.stage === 5 ? 'Le' : 'Depuis le'} ${date(dossier.stageChangedAt)}`
                    : null
                }
                desc={
                  s.state === 'now' && correcting
                    ? 'En pause : nous attendons votre correction.'
                    : s.desc
                }
              />
            ))}
          {rejected && (
            <Step
              state="fix"
              title="Vérification des pièces"
              when={`Depuis le ${date(dossier.stageChangedAt)}`}
              desc="En pause : votre dossier doit être corrigé."
            />
          )}
        </ol>
      </section>

      <div className="track-foot">
        <a
          className="btn btn-outline"
          href={ask(`Bonjour, j’ai une question sur mon dossier ${dossier.reference}.`)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={17} /> Poser une question
        </a>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            setDossier(null);
            setError(null);
            setFiche(null);
            setFichePhotos([]);
            setFicheError(null);
          }}
        >
          <Search size={17} /> Chercher un autre dossier
        </button>
      </div>
    </div>
  );
}

function Step({
  state,
  title,
  when,
  desc,
}: {
  state: keyof typeof STATE;
  title: string;
  when: string | null;
  desc: string;
}) {
  const { label, icon } = STATE[state];
  const Icon = title === 'Dossier déposé avec succès' && state === 'done' ? FileCheck2 : icon;
  return (
    <li className={`tl-item ${state}`}>
      <span className="dot">
        <Icon size={16} aria-hidden="true" />
      </span>
      <div className="grow">
        <div className="tl-title">
          {title}
          <span className={`st ${state}`}>{label}</span>
        </div>
        {when && <div className="hint">{when}</div>}
        <div className="t2">{desc}</div>
      </div>
    </li>
  );
}
