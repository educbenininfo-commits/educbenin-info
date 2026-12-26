'use client';

import { useState } from 'react';
import Link from 'next/link';

/** Shown after a demande is sent: the reference is the candidate's only key to the tracking page. */
export function DemandeConfirmation({ reference }: { reference: string }) {
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle');

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(reference);
      setCopy('done');
    } catch {
      setCopy('failed');
    }
  }

  return (
    <div className="confirm-panel">
      <div className="ok-badge">✓</div>
      <h3>Demande bien reçue</h3>
      <p style={{ color: 'var(--prod-ink-muted)', marginTop: 8, fontSize: 13.5 }}>
        Conservez votre référence de dossier et surveillez votre WhatsApp.
      </p>
      <div className="ref mono">{reference}</div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 10,
          marginTop: 18,
        }}
      >
        <button type="button" className="btn btn-outline" onClick={() => void copyReference()}>
          {copy === 'done' ? 'Référence copiée' : 'Copier la référence'}
        </button>
        <Link href="/suivre-mon-dossier" className="btn btn-primary">
          Suivre mon dossier
        </Link>
      </div>
      <p className="hint" role="status" style={{ marginTop: 10 }}>
        {copy === 'failed' && 'Copie impossible : notez la référence ci-dessus.'}
      </p>
    </div>
  );
}
