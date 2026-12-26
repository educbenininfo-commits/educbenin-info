'use client';

import { Send } from 'lucide-react';
import { useState } from 'react';
import { CountryPhoneInput } from '@/components/forms/CountryPhoneInput';
import { Notice } from '@/components/ui/Notice';
import { ContactApiError, createContactMessage } from '@/lib/contact-public-api';
import {
  buildDataRequest,
  DATA_REQUEST_KINDS,
  dataRequestErrors,
  type DataRequestInput,
} from '@/lib/data-request';
import { PrivacyNote } from './PrivacyNote';

const EMPTY: DataRequestInput = {
  kind: null,
  nom: '',
  reference: '',
  email: '',
  telephone: '',
  details: '',
};

export function DataRequestForm() {
  const [input, setInput] = useState(EMPTY);
  const [errors, setErrors] = useState<ReturnType<typeof dataRequestErrors>>({});
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  function set(patch: Partial<DataRequestInput>) {
    setInput((i) => ({ ...i, ...patch }));
    setErrors({});
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = dataRequestErrors(input);
    setErrors(found);
    setSendError(null);
    if (Object.keys(found).length) return;
    setSending(true);
    try {
      await createContactMessage(buildDataRequest(input));
      setSent(true);
    } catch (err) {
      setSendError(
        err instanceof ContactApiError && err.status === 429
          ? 'Trop de demandes envoyées. Réessayez dans une heure.'
          : 'Votre demande n’est pas partie. Vérifiez votre connexion et réessayez.',
      );
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <Notice tone="ok">
        <strong>Demande bien reçue.</strong> Nous pouvons vous contacter pour vérifier que c’est
        bien vous, puis nous vous répondons.
      </Notice>
    );
  }

  const err = (key: keyof typeof errors) =>
    errors[key] && (
      <span id={`md-${key}-err`} className="err-msg" role="alert">
        {errors[key]}
      </span>
    );
  const invalid = (key: keyof typeof errors) => ({
    className: errors[key] ? 'err' : '',
    'aria-invalid': Boolean(errors[key]),
    ...(errors[key] ? { 'aria-describedby': `md-${key}-err` } : {}),
  });

  return (
    <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 18, margin: '22px 0' }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <legend style={{ fontWeight: 600, marginBottom: 10 }}>Que voulez-vous faire ?</legend>
        <div className="pick-grid">
          {DATA_REQUEST_KINDS.map((k) => (
            <label key={k.id} className={`pick${input.kind === k.id ? ' on' : ''}`}>
              <input
                type="radio"
                name="md-kind"
                checked={input.kind === k.id}
                onChange={() => set({ kind: k.id })}
              />
              <span>
                {k.label}
                <span className="hint" style={{ display: 'block' }}>
                  {k.hint}
                </span>
              </span>
            </label>
          ))}
        </div>
        {err('kind')}
      </fieldset>
      <div className="row2">
        <div className="field">
          <label htmlFor="md-nom">Nom complet</label>
          <input
            id="md-nom"
            autoComplete="name"
            maxLength={120}
            value={input.nom}
            onChange={(e) => set({ nom: e.target.value })}
            {...invalid('nom')}
          />
          {err('nom')}
        </div>
        <div className="field">
          <label htmlFor="md-ref">Référence du dossier (si vous l’avez)</label>
          <input
            id="md-ref"
            maxLength={40}
            value={input.reference}
            onChange={(e) => set({ reference: e.target.value })}
          />
        </div>
      </div>
      <div className="row2">
        <div className="field">
          <label htmlFor="md-tel">Numéro WhatsApp</label>
          <CountryPhoneInput
            id="md-tel"
            error={Boolean(errors.contact)}
            value={input.telephone}
            onChange={(telephone) => set({ telephone })}
          />
          <span className="hint">Celui de votre dossier, si possible.</span>
        </div>
        <div className="field">
          <label htmlFor="md-email">E-mail</label>
          <input
            id="md-email"
            type="email"
            autoComplete="email"
            maxLength={200}
            value={input.email}
            onChange={(e) => set({ email: e.target.value })}
            {...invalid('contact')}
          />
          <span className="hint">Un seul des deux suffit.</span>
        </div>
      </div>
      {err('contact')}
      <div className="field">
        <label htmlFor="md-details">Précisions</label>
        <textarea
          id="md-details"
          rows={4}
          maxLength={3000}
          value={input.details}
          onChange={(e) => set({ details: e.target.value })}
          {...invalid('details')}
        />
        <span className="hint">
          Par exemple : ce qui est faux et la bonne information. N’envoyez pas de pièce d’identité
          ici.
        </span>
        {err('details')}
      </div>
      <PrivacyNote purpose="traiter votre demande et vous répondre" />
      {sendError && <Notice tone="error">{sendError}</Notice>}
      <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
        <Send size={17} /> {sending ? 'Envoi…' : 'Envoyer ma demande'}
      </button>
    </form>
  );
}
