'use client';

import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { fetchAuthFormState, submitAuthForm, type AuthTokenState } from '@/lib/dossiers-public-api';
import { TokenMessage, TokenPage } from '@/components/public/TokenPage';
import { Notice } from '@/components/ui/Notice';
import { PrivacyNote } from '@/components/public/PrivacyNote';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { PdfField } from '@/components/forms/PdfField';
import { sendErrorMessage } from '@/lib/demande-messages';
import { checkTotalSize, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from '@/lib/upload-limits';
import { CountrySelect } from '@/components/forms/CountrySelect';
import { CountryPhoneInput } from '@/components/forms/CountryPhoneInput';
import { DatePicker } from '@/components/forms/DatePicker';
import { detectDefaultCountry } from '@/lib/countries';
import { isValidBirthDate, isValidGraduationYear } from '@/lib/form-dates';
import { DOCTORAT, secondDiplomaTitle } from '@/lib/diploma-requirements';

const MAIL_NOTICE = (
  <>
    <strong>Surveillez votre boîte mail.</strong> Vous y recevrez, sous quelques jours, une
    attestation ou un récépissé pour chaque diplôme.
  </>
);

type ViewState = 'loading' | 'ready' | 'submitted' | AuthTokenState;

interface Institution {
  institution: string;
  email: string;
  annee: string;
  pays: string;
  adresse: string;
}

const EMPTY_INSTITUTION: Institution = {
  institution: '',
  email: '',
  annee: '',
  pays: '',
  adresse: '',
};

const REASON_COPY: Record<
  'invalid' | 'expired' | 'already-submitted' | 'wrong-stage',
  { title: string; body: string }
> = {
  invalid: {
    title: 'Lien invalide',
    body: "Ce lien d'authentification de diplôme n'est pas reconnu. Vérifiez le lien reçu par WhatsApp ou contactez notre équipe.",
  },
  expired: {
    title: 'Lien expiré',
    body: "Ce lien d'authentification de diplôme a expiré. Contactez notre équipe pour en recevoir un nouveau.",
  },
  'already-submitted': {
    title: 'Formulaire déjà soumis',
    body: "Vous avez déjà transmis vos informations d'authentification de diplôme pour ce dossier.",
  },
  'wrong-stage': {
    title: 'Étape non disponible',
    body: "Ce formulaire n'est plus disponible pour ce dossier — son traitement a avancé à une autre étape.",
  },
};

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export function AuthDiplomeForm({ token }: { token: string }) {
  const [view, setView] = useState<ViewState>('loading');
  const [reference, setReference] = useState('');
  // Diploma asked on top of the Bac — depends on the category, null = Bac only.
  const [secondDiploma, setSecondDiploma] = useState<string | null>(DOCTORAT);
  const [progress, setProgress] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Record<string, Blob[]>>({});

  const [personal, setPersonal] = useState({
    nom: '',
    prenom: '',
    naissance: '',
    lieuNaissance: '',
    nationalite: detectDefaultCountry(),
    adresse: '',
    piece: '',
    pieceRef: '',
    email: '',
    tel: '',
  });
  const [bac, setBac] = useState<Institution>({
    ...EMPTY_INSTITUTION,
    pays: detectDefaultCountry(),
  });
  const [doctorat, setDoctorat] = useState<Institution>({
    ...EMPTY_INSTITUTION,
    pays: detectDefaultCountry(),
  });
  // null = not answered yet: "already authenticated?" comes first.
  const [already, setAlready] = useState<boolean | null>(null);
  const [diplomeNonFrancais, setDiplomeNonFrancais] = useState(false);
  const [documentsBac, setDocumentsBac] = useState<File | null>(null);
  const [documentsDoctorat, setDocumentsDoctorat] = useState<File | null>(null);
  const [documentsBacTraduit, setDocumentsBacTraduit] = useState<File | null>(null);
  const [documentsDoctoratTraduit, setDocumentsDoctoratTraduit] = useState<File | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await fetchAuthFormState(token);
      if (cancelled) return;
      if (result.valid) {
        setReference(result.reference);
        setSecondDiploma(result.secondDiploma);
        // Prefill on a resend-for-correction — the candidate's previous
        // answers are already on file, they only need to fix what's wrong.
        if (result.authFormData) {
          setAlready(false);
          const d = result.authFormData;
          setPersonal({
            nom: d.nom,
            prenom: d.prenom,
            naissance: d.naissance,
            lieuNaissance: d.lieuNaissance,
            nationalite: d.nationalite,
            adresse: d.adresse,
            piece: d.piece,
            pieceRef: d.pieceRef,
            email: d.email,
            tel: d.tel,
          });
          setBac(d.bac);
          if (d.doctorat) setDoctorat(d.doctorat);
          setDiplomeNonFrancais(d.diplomeNonFrancais);
        }
        setView('ready');
      } else {
        setView(result);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  function personalField(key: keyof typeof personal) {
    return {
      value: personal[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        setPersonal((prev) => ({ ...prev, [key]: e.target.value })),
    };
  }
  function institutionField(
    which: 'bac' | 'doctorat',
    key: keyof Institution,
  ): { value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void } {
    const [state, setState] = which === 'bac' ? [bac, setBac] : [doctorat, setDoctorat];
    return {
      value: state[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setState((prev) => ({ ...prev, [key]: e.target.value })),
    };
  }
  const hasErr = (key: string) => key in errors;
  const message = (key: string) => errors[key] && <span className="err-msg">{errors[key]}</span>;
  const translated = diplomeNonFrancais && !already;
  const fileCount = (secondDiploma ? 2 : 1) * (translated ? 2 : 1);
  function answer(value: boolean) {
    if (value === already) return;
    setAlready(value);
    // A diploma must not be sent as a proof, or the reverse.
    setDocumentsBac(null);
    setDocumentsDoctorat(null);
    setDocumentsBacTraduit(null);
    setDocumentsDoctoratTraduit(null);
    setPhotos({});
    setErrors({});
    setSubmitError(null);
  }
  function document(
    key: string,
    label: string,
    file: File | null,
    setFile: (file: File | null) => void,
  ) {
    return (
      <div className="field" key={key} role="group" aria-label={label}>
        <strong className="doc-name">{label}</strong>
        <PdfField
          file={file}
          onFile={(f) => {
            setFile(f);
            setErrors(({ [key]: _done, ...rest }) => rest);
            setSubmitError(null);
          }}
          photos={photos[key] ?? []}
          onPhotos={(list) => setPhotos((prev) => ({ ...prev, [key]: list }))}
          photoMaxBytes={Math.floor(MAX_UPLOAD_BYTES / fileCount) - 20_000}
          error={errors[key] ?? null}
          emptyLabel="Aucun document ajouté"
        />
      </div>
    );
  }
  function refuse(found: Record<string, string>) {
    setErrors(found);
    setSubmitError('Il reste des points à compléter, indiqués en rouge ci-dessus.');
    requestAnimationFrame(() =>
      window.document.querySelector('.wz .err-msg')?.scrollIntoView({ block: 'center' }),
    );
  }

  async function handleSubmit() {
    const found: Record<string, string> = {};
    const check = (group: string, values: object) => {
      for (const [k, v] of Object.entries(values))
        if (!String(v).trim()) found[`${group}.${k}`] = 'À compléter.';
        else if (k === 'email' && !isEmail(String(v)))
          found[`${group}.${k}`] = 'Adresse incomplète. Exemple : nom@exemple.com';
        else if (k === 'annee' && !isValidGraduationYear(String(v)))
          found[`${group}.${k}`] = 'Écrivez l’année en 4 chiffres, par exemple 2016.';
    };
    if (!already) {
      check('personal', personal);
      check('bac', bac);
      if (secondDiploma) check('doctorat', doctorat);
    }
    if (!already && personal.naissance && !isValidBirthDate(personal.naissance))
      found['personal.naissance'] = 'Vérifiez cette date : jour, mois puis année.';
    const files = [
      ['documentsBac', documentsBac, true],
      ['documentsDoctorat', documentsDoctorat, Boolean(secondDiploma)],
      ['documentsBacTraduit', documentsBacTraduit, translated],
      ['documentsDoctoratTraduit', documentsDoctoratTraduit, Boolean(secondDiploma) && translated],
    ] as const;
    for (const [key, file, wanted] of files)
      if (wanted && !file) found[key] = 'Ajoutez ce document en PDF.';
    if (Object.keys(found).length > 0) return refuse(found);

    const tooBig = checkTotalSize(
      files.flatMap(([, file, wanted]) => (wanted && file ? [file] : [])),
    );
    if (tooBig) {
      setErrors({});
      setSubmitError(tooBig);
      return;
    }

    setErrors({});
    setSubmitError(null);
    setProgress(0);
    try {
      const form = new FormData();
      form.append('documentsBac', documentsBac!);
      if (secondDiploma) form.append('documentsDoctorat', documentsDoctorat!);
      if (already) form.append('dejaAuthentifie', 'true');
      else {
        for (const [k, v] of Object.entries(personal)) form.append(k, v.trim());
        for (const [k, v] of Object.entries(bac)) form.append(`bac.${k}`, v.trim());
        if (secondDiploma)
          for (const [k, v] of Object.entries(doctorat)) form.append(`doctorat.${k}`, v.trim());
        form.append('diplomeNonFrancais', String(diplomeNonFrancais));
      }
      if (translated) {
        form.append('documentsBacTraduit', documentsBacTraduit!);
        if (secondDiploma) form.append('documentsDoctoratTraduit', documentsDoctoratTraduit!);
      }

      await submitAuthForm(token, form, setProgress);
      setView('submitted');
    } catch (err) {
      setSubmitError(sendErrorMessage(err));
    } finally {
      setProgress(null);
    }
  }

  if (view === 'loading') return <TokenMessage kind="wait" title="Ouverture du formulaire…" />;

  if (view === 'submitted')
    return (
      <TokenMessage
        kind="ok"
        title={
          already
            ? secondDiploma
              ? 'Preuves bien reçues'
              : 'Preuve bien reçue'
            : 'Formulaire bien reçu'
        }
      >
        <p>Dossier {reference}</p>
        {already ? (
          <p>
            Vous n&rsquo;avez rien d&rsquo;autre à faire. Nous vérifions, puis nous continuons votre
            dossier.
          </p>
        ) : (
          <Notice tone="warn">{MAIL_NOTICE}</Notice>
        )}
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

  return (
    <TokenPage>
      <div className="page-head pw">
        <div className="k">Formulaire d&rsquo;authentification</div>
        <h1>Authentification de {secondDiploma ? 'vos diplômes' : 'votre diplôme'}</h1>
        <p>
          {secondDiploma
            ? `Diplômes concernés : Baccalauréat et ${secondDiploma}.`
            : 'Diplôme concerné : Baccalauréat.'}
        </p>
      </div>

      <div
        className="section pw wz wz-stack"
        onChange={(e) => {
          // A field being corrected is no longer shown in red.
          const key = (e.target as HTMLElement).id.replace('auth-', '').replace('-', '.');
          if (key in errors) setErrors(({ [key]: _done, ...rest }) => rest);
        }}
      >
        <Notice tone="info">
          Dossier <strong className="mono">{reference}</strong>.
          {already === false && (
            <>
              {' '}
              Écrivez votre nom et votre prénom <strong>exactement comme sur votre diplôme</strong>.
            </>
          )}
        </Notice>

        <fieldset className="panel">
          <legend className="sr-only">
            Avez-vous déjà fait authentifier {secondDiploma ? 'vos diplômes' : 'votre diplôme'} ?
          </legend>
          <h2 aria-hidden="true">
            Avez-vous déjà fait authentifier {secondDiploma ? 'vos diplômes' : 'votre diplôme'}
            &nbsp;?
          </h2>
          <div className="pick-grid">
            {[
              {
                value: true,
                label: secondDiploma ? 'Oui, les deux' : 'Oui',
                hint: secondDiploma
                  ? 'Envoyez seulement la preuve pour chaque diplôme.'
                  : 'Envoyez seulement la preuve.',
              },
              {
                value: false,
                label: secondDiploma ? 'Non, ou un seul' : 'Non',
                hint: 'Remplissez le formulaire, nous nous en occupons.',
              },
            ].map((o) => (
              <label key={o.label} className={`pick${already === o.value ? ' on' : ''}`}>
                <input
                  type="radio"
                  name="deja-authentifie"
                  checked={already === o.value}
                  onChange={() => answer(o.value)}
                />
                <span>
                  {o.label}
                  <span className="hint" style={{ display: 'block' }}>
                    {o.hint}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {already && (
          <div className="doc-card">
            <div className="section-lbl" style={{ marginTop: 0 }}>
              {secondDiploma ? 'Vos preuves d’authentification' : 'Votre preuve d’authentification'}
            </div>
            <p className="hint">
              Ajoutez l&rsquo;attestation ou le récépissé qui montre que l&rsquo;authentification
              est faite. {MAX_UPLOAD_MB} Mo au maximum{secondDiploma ? ' pour les deux' : ''}. Une
              photo nette convient aussi.
            </p>
            {document('documentsBac', 'Preuve pour le Baccalauréat', documentsBac, setDocumentsBac)}
            {secondDiploma &&
              document(
                'documentsDoctorat',
                `Preuve pour ${secondDiploma === 'Licence' ? 'la' : 'le'} ${secondDiploma}`,
                documentsDoctorat,
                setDocumentsDoctorat,
              )}
          </div>
        )}

        {already === false && (
          <div className="doc-card">
            <div className="section-lbl" style={{ marginTop: 0 }}>
              Informations personnelles
            </div>
            <div className="row2">
              <div className="field">
                <label htmlFor="auth-personal-nom">Nom</label>
                <input
                  id="auth-personal-nom"
                  className={hasErr('personal.nom') ? 'err' : undefined}
                  placeholder="SOSSOU"
                  {...personalField('nom')}
                />
                {message('personal.nom')}
              </div>
              <div className="field">
                <label htmlFor="auth-personal-prenom">Prénom(s)</label>
                <input
                  id="auth-personal-prenom"
                  className={hasErr('personal.prenom') ? 'err' : undefined}
                  placeholder="Théodore"
                  {...personalField('prenom')}
                />
                {message('personal.prenom')}
              </div>
            </div>
            <div className="row2">
              <div className="field">
                <label htmlFor="auth-personal-naissance">Date de naissance</label>
                <DatePicker
                  id="auth-personal-naissance"
                  error={hasErr('personal.naissance')}
                  value={personal.naissance}
                  onChange={(v) => {
                    setPersonal((p) => ({ ...p, naissance: v }));
                    setErrors(({ 'personal.naissance': _done, ...rest }) => rest);
                  }}
                />
                {message('personal.naissance')}
              </div>
              <div className="field">
                <label htmlFor="auth-personal-lieuNaissance">Lieu de naissance</label>
                <input
                  id="auth-personal-lieuNaissance"
                  className={hasErr('personal.lieuNaissance') ? 'err' : undefined}
                  placeholder="Cotonou"
                  {...personalField('lieuNaissance')}
                />
                {message('personal.lieuNaissance')}
              </div>
            </div>
            <div className="row2">
              <div className="field">
                <label htmlFor="auth-personal-nationalite">Nationalité</label>
                <CountrySelect
                  id="auth-personal-nationalite"
                  error={hasErr('personal.nationalite')}
                  value={personal.nationalite}
                  onChange={(v) => setPersonal((p) => ({ ...p, nationalite: v }))}
                />
                {message('personal.nationalite')}
              </div>
              <div className="field">
                <label htmlFor="auth-personal-adresse">Adresse actuelle</label>
                <input
                  id="auth-personal-adresse"
                  className={hasErr('personal.adresse') ? 'err' : undefined}
                  placeholder="Cotonou, Bénin"
                  {...personalField('adresse')}
                />
                {message('personal.adresse')}
              </div>
            </div>
            <div className="row2">
              <div className="field">
                <label htmlFor="auth-personal-piece">Type de pièce d&rsquo;identité</label>
                <select
                  id="auth-personal-piece"
                  className={hasErr('personal.piece') ? 'err' : undefined}
                  {...personalField('piece')}
                >
                  <option value="">Sélectionnez…</option>
                  <option value="Carte d'identité (CIP)">Carte d&rsquo;identité (CIP)</option>
                  <option value="Passeport">Passeport</option>
                </select>
                {message('personal.piece')}
              </div>
              <div className="field">
                <label htmlFor="auth-personal-pieceRef">Référence de la pièce</label>
                <input
                  id="auth-personal-pieceRef"
                  className={hasErr('personal.pieceRef') ? 'err' : undefined}
                  placeholder="N° du document"
                  {...personalField('pieceRef')}
                />
                {message('personal.pieceRef')}
              </div>
            </div>
            <div className="row2">
              <div className="field">
                <label htmlFor="auth-personal-email">E-mail</label>
                <input
                  id="auth-personal-email"
                  type="email"
                  className={hasErr('personal.email') ? 'err' : undefined}
                  placeholder="vous@exemple.bj"
                  {...personalField('email')}
                />
                {message('personal.email')}
              </div>
              <div className="field">
                <label htmlFor="auth-personal-tel">Téléphone</label>
                <CountryPhoneInput
                  id="auth-personal-tel"
                  error={hasErr('personal.tel')}
                  value={personal.tel}
                  onChange={(v) => setPersonal((p) => ({ ...p, tel: v }))}
                />
                {message('personal.tel')}
              </div>
            </div>

            <div className="section-lbl">Diplôme du Baccalauréat</div>
            <p className="hint" style={{ marginTop: -8, marginBottom: 10 }}>
              Si votre diplôme n&rsquo;est pas rédigé en français, faites-le traduire par le
              ministère des Affaires étrangères de votre pays avant de le soumettre.
            </p>
            <div className="row2">
              <div className="field">
                <label htmlFor="auth-bac-institution">
                  Institution étatique délivrant ce diplôme
                </label>
                <input
                  id="auth-bac-institution"
                  className={hasErr('bac.institution') ? 'err' : undefined}
                  placeholder="Office du Baccalauréat du Bénin"
                  {...institutionField('bac', 'institution')}
                />
                {message('bac.institution')}
              </div>
              <div className="field">
                <label htmlFor="auth-bac-email">E-mail de l&rsquo;institution</label>
                <input
                  id="auth-bac-email"
                  type="email"
                  className={hasErr('bac.email') ? 'err' : undefined}
                  placeholder="contact@institution.bj"
                  {...institutionField('bac', 'email')}
                />
                {message('bac.email')}
              </div>
            </div>
            <div className="row2">
              <div className="field">
                <label htmlFor="auth-bac-annee">Année d&rsquo;obtention</label>
                <input
                  id="auth-bac-annee"
                  className={hasErr('bac.annee') ? 'err' : undefined}
                  placeholder="2016"
                  inputMode="numeric"
                  maxLength={4}
                  {...institutionField('bac', 'annee')}
                />
                {message('bac.annee')}
              </div>
              <div className="field">
                <label htmlFor="auth-bac-pays">Pays d&rsquo;obtention</label>
                <CountrySelect
                  id="auth-bac-pays"
                  error={hasErr('bac.pays')}
                  value={bac.pays}
                  onChange={(v) => setBac((p) => ({ ...p, pays: v }))}
                />
                {message('bac.pays')}
              </div>
            </div>
            <div className="field">
              <label htmlFor="auth-bac-adresse">Adresse de l&rsquo;institution</label>
              <input
                id="auth-bac-adresse"
                className={hasErr('bac.adresse') ? 'err' : undefined}
                placeholder="Adresse précise"
                {...institutionField('bac', 'adresse')}
              />
              {message('bac.adresse')}
            </div>

            {secondDiploma && (
              <>
                <div className="section-lbl">{secondDiplomaTitle(secondDiploma)}</div>
                <div className="row2">
                  <div className="field">
                    <label htmlFor="auth-doctorat-institution">
                      Institution étatique délivrant ce diplôme
                    </label>
                    <input
                      id="auth-doctorat-institution"
                      className={hasErr('doctorat.institution') ? 'err' : undefined}
                      placeholder="Nom de l'institution"
                      {...institutionField('doctorat', 'institution')}
                    />
                    {message('doctorat.institution')}
                  </div>
                  <div className="field">
                    <label htmlFor="auth-doctorat-email">E-mail de l&rsquo;institution</label>
                    <input
                      id="auth-doctorat-email"
                      type="email"
                      className={hasErr('doctorat.email') ? 'err' : undefined}
                      placeholder="contact@institution.bj"
                      {...institutionField('doctorat', 'email')}
                    />
                    {message('doctorat.email')}
                  </div>
                </div>
                <div className="row2">
                  <div className="field">
                    <label htmlFor="auth-doctorat-annee">Année d&rsquo;obtention</label>
                    <input
                      id="auth-doctorat-annee"
                      className={hasErr('doctorat.annee') ? 'err' : undefined}
                      placeholder="2023"
                      inputMode="numeric"
                      maxLength={4}
                      {...institutionField('doctorat', 'annee')}
                    />
                    {message('doctorat.annee')}
                  </div>
                  <div className="field">
                    <label htmlFor="auth-doctorat-pays">Pays d&rsquo;obtention</label>
                    <CountrySelect
                      id="auth-doctorat-pays"
                      error={hasErr('doctorat.pays')}
                      value={doctorat.pays}
                      onChange={(v) => setDoctorat((p) => ({ ...p, pays: v }))}
                    />
                    {message('doctorat.pays')}
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="auth-doctorat-adresse">Adresse de l&rsquo;institution</label>
                  <input
                    id="auth-doctorat-adresse"
                    className={hasErr('doctorat.adresse') ? 'err' : undefined}
                    placeholder="Adresse précise"
                    {...institutionField('doctorat', 'adresse')}
                  />
                  {message('doctorat.adresse')}
                </div>
              </>
            )}
            <div className="section-lbl">Documents à authentifier</div>
            <p className="hint">
              Tous vos documents réunis : {MAX_UPLOAD_MB} Mo au maximum. Vous pouvez aussi les
              photographier.
            </p>
            {document('documentsBac', 'Diplôme du Baccalauréat', documentsBac, setDocumentsBac)}
            {secondDiploma &&
              document(
                'documentsDoctorat',
                secondDiplomaTitle(secondDiploma),
                documentsDoctorat,
                setDocumentsDoctorat,
              )}

            <label
              className="check-row"
              style={{
                marginTop: 10,
                background: 'var(--prod-gold-tint)',
                padding: 12,
                borderRadius: 10,
              }}
            >
              <input
                type="checkbox"
                checked={diplomeNonFrancais}
                onChange={(e) => setDiplomeNonFrancais(e.target.checked)}
              />
              <span>
                Cocher cette case si l&rsquo;original de votre diplôme n&rsquo;est pas en français,
                afin d&rsquo;ajouter les documents traduits.
              </span>
            </label>

            {diplomeNonFrancais && (
              <>
                {document(
                  'documentsBacTraduit',
                  'Traduction du diplôme du Baccalauréat',
                  documentsBacTraduit,
                  setDocumentsBacTraduit,
                )}
                {secondDiploma &&
                  document(
                    'documentsDoctoratTraduit',
                    `Traduction, ${secondDiplomaTitle(secondDiploma)}`,
                    documentsDoctoratTraduit,
                    setDocumentsDoctoratTraduit,
                  )}
              </>
            )}
          </div>
        )}

        {already !== null && (
          <>
            {!already && <Notice tone="warn">{MAIL_NOTICE}</Notice>}
            <PrivacyNote
              purpose={
                already
                  ? 'vérifier vos documents et suivre votre dossier'
                  : 'faire authentifier vos diplômes et suivre votre dossier'
              }
            />
            {submitError && <Notice tone="error">{submitError}</Notice>}
            {progress !== null ? (
              <div className="panel" role="status">
                <strong>Envoi en cours, {progress} %</strong>
                <ProgressBar value={progress} label="Envoi du formulaire" />
                <p className="hint">Gardez cette page ouverte jusqu&rsquo;à la fin.</p>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={() => void handleSubmit()}
              >
                <Send size={17} /> {already ? 'Envoyer' : 'Envoyer mes informations'}
              </button>
            )}
          </>
        )}
      </div>
    </TokenPage>
  );
}
