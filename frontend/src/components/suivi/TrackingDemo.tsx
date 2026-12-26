'use client';

import { useRef, useState } from 'react';
import { lookupDossier, uploadFiche, type LookupResult } from '@/lib/dossiers-public-api';
import { CountryPhoneInput } from '@/components/forms/CountryPhoneInput';
import { UploadHint } from '@/components/forms/UploadHint';
import { formatRelativeTime } from '@/lib/dossiers-data';
import type { TrackingStageState } from '@/lib/tracking-stage';
import { trackingSteps } from '@/lib/tracking-steps';
import { whatsappLink } from '@/lib/contact-display';

// DESIGN-SPEC.md section "3. Suivre mon dossier" + educbenin-prototype.html
// (#trackPick / #timeline / renderTimeline). The prototype's own demo state
// selector is gone — see Task 20 of
// docs/superpowers/plans/2026-09-03-dossiers-backend.md for why. Search now
// calls the real GET /api/dossiers/lookup route; the fiche transmission
// button (visible at stage 3) calls the real
// POST /api/dossiers/lookup/fiche route.

// Official registration portal, named across the site (DisclaimerBar,
// Mentions légales, Non-affiliation) but only ever as plain text until now —
// this is the one step where the candidate actually needs to go there, so
// it's a real link, opened in a new tab rather than requiring copy/paste.
const CUO_URL = 'https://cuo.sigan-uac.bj';

const STATE_LABEL: Record<TrackingStageState, string> = {
  done: 'Terminé',
  now: 'En cours',
  next: 'À venir',
};

export function TrackingDemo({ contactWhatsapp }: { contactWhatsapp: string }) {
  const [refInput, setRefInput] = useState('');
  const [waInput, setWaInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [dossier, setDossier] = useState<LookupResult | null>(null);

  const [ficheFile, setFicheFile] = useState<File | null>(null);
  const [ficheSubmitting, setFicheSubmitting] = useState(false);
  const [ficheError, setFicheError] = useState<string | null>(null);
  const ficheInputRef = useRef<HTMLInputElement>(null);

  async function handleSearch() {
    setSearchError(null);
    if (!refInput.trim() || !waInput.trim()) {
      setSearchError('Renseignez votre référence de dossier et votre numéro WhatsApp.');
      return;
    }
    setLoading(true);
    try {
      const result = await lookupDossier(refInput.trim(), waInput.trim());
      if (!result.ok) {
        setDossier(null);
        setSearchError(
          'Aucun dossier trouvé pour ces informations. Vérifiez votre référence et votre numéro WhatsApp.',
        );
        return;
      }
      setDossier(result.data);
    } finally {
      setLoading(false);
    }
  }

  async function handleFicheSubmit() {
    if (!ficheFile || !dossier) return;
    setFicheError(null);
    setFicheSubmitting(true);
    try {
      const form = new FormData();
      form.append('reference', refInput.trim());
      form.append('whatsapp', waInput.trim());
      form.append('file', ficheFile);
      await uploadFiche(form);
      setDossier({ ...dossier, ficheUploaded: true });
      setFicheFile(null);
    } catch {
      setFicheError('Impossible de transmettre votre fiche. Merci de réessayer.');
    } finally {
      setFicheSubmitting(false);
    }
  }

  const active = dossier?.stage ?? null;
  const steps = dossier ? trackingSteps(dossier) : [];

  return (
    <>
      <div className="search-card">
        <div className="row2">
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Référence de dossier</label>
            <input
              placeholder="EB-092026-001"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Numéro WhatsApp</label>
            <CountryPhoneInput value={waInput} onChange={setWaInput} />
          </div>
        </div>
        {searchError && (
          <p className="err-msg" style={{ marginTop: 10 }}>
            {searchError}
          </p>
        )}
        <button
          type="button"
          className={`btn btn-primary btn-block${loading ? ' is-disabled' : ''}`}
          style={{ marginTop: 14 }}
          disabled={loading}
          onClick={handleSearch}
        >
          {loading ? 'Recherche…' : 'Afficher mon dossier'}
        </button>
      </div>

      {active !== null && (
        <div className="timeline" style={{ marginTop: 18 }}>
          {active === 0 ? (
            <div className="tl-row">
              <div className="tl-node">
                <div
                  className="tl-dot"
                  style={{ background: 'var(--prod-danger)', borderColor: 'var(--prod-danger)' }}
                />
              </div>
              <div className="tl-body">
                <div className="tl-title">
                  Dossier rejeté <span className="st danger">À corriger</span>
                </div>
                <div className="tl-desc">
                  Motif : {dossier?.motifRejet || 'aucun motif communiqué.'}
                </div>
                <div className="comment-note">
                  💬 Pour corriger votre dossier, écrivez-nous sur WhatsApp : notre équipe vous
                  indiquera quoi reprendre et vous enverra un lien de correction.
                </div>
                <div style={{ marginTop: 10 }}>
                  <a
                    className="btn btn-primary btn-sm"
                    href={whatsappLink(
                      contactWhatsapp,
                      `Bonjour, je souhaite corriger mon dossier ${dossier?.reference ?? ''}.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Corriger mon dossier via WhatsApp
                  </a>
                </div>
              </div>
            </div>
          ) : (
            steps.map(({ n, title, desc, state }, i) => {
              return (
                <div key={n} className="tl-row">
                  <div className="tl-node">
                    <div
                      className={`tl-dot${state === 'done' ? ' done' : state === 'now' ? ' now' : ''}`}
                    />
                    {i < steps.length - 1 && (
                      <div className={`tl-line${state === 'done' ? ' done' : ''}`} />
                    )}
                  </div>
                  <div className="tl-body">
                    <div className="tl-title">
                      {title}
                      <span className={`st ${state}`}>{STATE_LABEL[state]}</span>
                    </div>
                    <div className="tl-desc">{desc}</div>
                    {n === 2 && state === 'now' && dossier?.authStatus === 'sent' && (
                      <div className="comment-note">
                        💬 Consultez votre WhatsApp : le formulaire d&rsquo;authentification de
                        diplôme vous attend.
                      </div>
                    )}
                    {n === 3 && state === 'now' && (
                      <>
                        <div className="cuo-note">
                          Inscrivez-vous sur{' '}
                          <a href={CUO_URL} target="_blank" rel="noopener noreferrer">
                            <strong>cuo.sigan-uac.bj</strong>
                          </a>
                          , puis transmettez votre fiche d&rsquo;inscription ci-dessous.
                        </div>
                        {dossier?.ficheUploaded ? (
                          <div className="comment-note" style={{ marginTop: 10 }}>
                            ✓ Fiche d&rsquo;inscription transmise.
                          </div>
                        ) : (
                          <>
                            <UploadHint maxMb={10} />
                            <div
                              className="dropzone"
                              style={{ marginTop: 10 }}
                              onClick={() => ficheInputRef.current?.click()}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => {
                                e.preventDefault();
                                const dropped = e.dataTransfer.files[0];
                                if (dropped) setFicheFile(dropped);
                              }}
                            >
                              {ficheFile
                                ? ficheFile.name
                                : 'Glissez votre fiche d’inscription ici, ou cliquez pour parcourir'}
                            </div>
                            <input
                              ref={ficheInputRef}
                              type="file"
                              accept="application/pdf"
                              hidden
                              onChange={(e) => setFicheFile(e.target.files?.[0] ?? null)}
                            />
                            {ficheError && (
                              <p className="err-msg" style={{ marginTop: 6 }}>
                                {ficheError}
                              </p>
                            )}
                            <button
                              type="button"
                              className={`btn btn-primary btn-sm${!ficheFile || ficheSubmitting ? ' is-disabled' : ''}`}
                              disabled={!ficheFile || ficheSubmitting}
                              style={{ marginTop: 8 }}
                              onClick={handleFicheSubmit}
                            >
                              {ficheSubmitting
                                ? 'Envoi en cours…'
                                : "Transmettre ma fiche d'inscription"}
                            </button>
                          </>
                        )}
                      </>
                    )}
                    {n === 5 && state === 'done' && (
                      <div className="cuo-note">
                        📄 Preuve de dépôt —{' '}
                        {dossier?.recepisseUrl ? (
                          <a href={dossier.recepisseUrl} target="_blank" rel="noopener noreferrer">
                            <strong>télécharger le PDF</strong>
                          </a>
                        ) : (
                          <strong>en cours de mise à disposition</strong>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Public comments from the back-office — always shown, regardless of
          the dossier's stage or status (previously not fetched/rendered at
          all, so a comment posted on a rejected or "en attente" dossier
          never reached the candidate). */}
      {dossier && dossier.comments.length > 0 && (
        <div className="timeline" style={{ marginTop: 18 }}>
          <div className="tl-row">
            <div className="tl-body" style={{ paddingBottom: 0 }}>
              <div className="tl-title">Messages de l&rsquo;équipe Educ Bénin</div>
              {dossier.comments.map((c) => (
                <div key={c.id} className="comment-note" style={{ marginTop: 10 }}>
                  💬 {c.text}
                  <div className="hint" style={{ marginTop: 4 }}>
                    {formatRelativeTime(c.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
