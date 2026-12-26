// frontend/src/components/backoffice/dossiers/RejectedDossiersList.tsx
'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarClock, FileQuestion, FolderX } from 'lucide-react';
import { useApi, invalidateCache } from '@/lib/useApi';
import {
  displayName,
  programmeLabel,
  matchesDossierSearch,
  type DossierListItem,
} from '@/lib/dossiers-data';
import { restoreDossier } from '@/lib/dossiers-admin-api';
import { ecoleBadgeClass } from '@/lib/ecole-display';
import { ListGridToggle, type ViewMode } from '@/components/backoffice/ListGridToggle';
import { StatCard } from '@/components/backoffice/StatCard';
import { DateRangeFilter } from '@/components/backoffice/DateRangeFilter';
import { DATE_RANGE_LABELS, inDateRange, type DateRangePreset } from '@/lib/date-range';
import { useBackofficeAdmin } from '@/contexts/BackofficeAdminContext';
import { canOnModule } from '@/lib/backoffice-nav';
import { DossierModal } from './DossierModal';

interface DossiersResponse {
  items: DossierListItem[];
  counts: Record<string, number>;
}

export function RejectedDossiersList() {
  const canRestore = canOnModule(useBackofficeAdmin(), 'dossiersRejetes', 'manage');
  const searchParams = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>('list');
  const [period, setPeriod] = useState<DateRangePreset>('all');

  const { data, loading, refresh } = useApi<DossiersResponse>('/api/admin/dossiers?stage=0');
  const items = data?.items ?? [];

  async function handleRestore(id: string) {
    setError(null);
    setConfirmId(null);
    setRestoringId(id);
    try {
      await restoreDossier(id);
      // Restoring moves the dossier out of stage 0 and into the normal
      // Dossiers list (stage=all) — that cache entry is now stale too.
      invalidateCache('/api/admin/dossiers?stage=all');
      await refresh();
    } catch {
      setError('Impossible de restaurer ce dossier.');
    } finally {
      setRestoringId(null);
    }
  }

  // A rejected dossier's stageChangedAt is its rejection date, so the période
  // filter and the cadrans count rejections, not submissions.
  const inPeriod = items.filter((d) => inDateRange(d.stageChangedAt, period));
  const visibleItems = inPeriod.filter((d) => matchesDossierSearch(d, query));
  const sevenDaysAgo = Date.now() - 7 * 24 * 3600 * 1000;
  const kpi = {
    total: inPeriod.length,
    semaine: items.filter((d) => new Date(d.stageChangedAt).getTime() >= sevenDaysAgo).length,
    sansMotif: inPeriod.filter((d) => !d.motifRejet?.trim()).length,
  };
  const v = (n: number) => (loading && !data ? '—' : n);

  const restoreButton = (d: DossierListItem) =>
    confirmId === d.id ? (
      <div onClick={(e) => e.stopPropagation()}>
        <div className="hint" style={{ marginBottom: 6 }}>
          Restaurer vers « Dossiers reçus&nbsp;» ?
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void handleRestore(d.id)}
          >
            Confirmer
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setConfirmId(null)}
          >
            Annuler
          </button>
        </div>
      </div>
    ) : (
      <button
        type="button"
        className={`btn btn-outline btn-sm${!canRestore || restoringId === d.id ? ' is-disabled' : ''}`}
        disabled={!canRestore || restoringId === d.id}
        onClick={(e) => {
          e.stopPropagation();
          setConfirmId(d.id);
        }}
      >
        {restoringId === d.id ? 'Restauration…' : 'Restaurer'}
      </button>
    );

  return (
    <>
      <div className="bo-page-head">
        <div>
          <h3 className="bo-h1">Dossiers rejetés</h3>
          <div className="bo-sub">Restaurables à tout moment vers « Dossiers reçus&nbsp;».</div>
        </div>
        <div className="bo-head-actions">
          <DateRangeFilter value={period} onChange={setPeriod} />
        </div>
      </div>

      <div className="stat-grid kpi-3">
        <StatCard
          label="Dossiers rejetés"
          value={v(kpi.total)}
          icon={FolderX}
          chip="danger"
          caption={DATE_RANGE_LABELS[period]}
          featured
        />
        <StatCard
          label="Rejetés cette semaine"
          value={v(kpi.semaine)}
          icon={CalendarClock}
          chip="warning"
          caption="7 derniers jours"
        />
        <StatCard
          label="Sans motif renseigné"
          value={v(kpi.sansMotif)}
          icon={FileQuestion}
          chip="violet"
          caption="À compléter pour l’historique"
        />
      </div>

      <div className="list-toolbar" style={{ justifyContent: 'flex-end' }}>
        <ListGridToggle mode={view} onChange={setView} />
      </div>

      {error && (
        <p className="err-msg" style={{ marginBottom: 10 }}>
          {error}
        </p>
      )}

      {view === 'list' ? (
        <div className="tablewrap">
          <table className="dtable">
            <thead>
              <tr>
                <th>Dossier</th>
                <th>Spécialité</th>
                <th>Motif</th>
                <th>Rejeté le</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading && !data ? (
                <tr>
                  <td colSpan={5} className="hint">
                    Chargement…
                  </td>
                </tr>
              ) : visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="hint">
                    {query
                      ? 'Aucun dossier rejeté ne correspond à cette recherche.'
                      : 'Aucun dossier rejeté pour le moment.'}
                  </td>
                </tr>
              ) : (
                visibleItems.map((d) => (
                  <tr key={d.id} onClick={() => setOpenId(d.id)} style={{ cursor: 'pointer' }}>
                    <td>
                      {displayName(d.nom, d.prenom)} · {d.reference}
                    </td>
                    <td>{programmeLabel(d)}</td>
                    <td className="rej-reason">{d.motifRejet || '—'}</td>
                    <td className="mono">
                      {new Date(d.stageChangedAt).toLocaleDateString('fr-FR')}
                    </td>
                    <td>{restoreButton(d)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : loading && !data ? (
        <div className="dossier-empty">Chargement…</div>
      ) : visibleItems.length === 0 ? (
        <div className="dossier-empty">
          {query
            ? 'Aucun dossier rejeté ne correspond à cette recherche.'
            : 'Aucun dossier rejeté pour le moment.'}
        </div>
      ) : (
        <div className="bo-grid">
          {visibleItems.map((d) => (
            <div key={d.id} className="bo-card" onClick={() => setOpenId(d.id)}>
              <div className="bo-card-title">{displayName(d.nom, d.prenom)}</div>
              <div className="bo-card-row">
                <span>{programmeLabel(d)}</span>
                <span className="mono">{d.reference}</span>
              </div>
              <div className="bo-card-badges">
                <span className={`badge-ecole ${ecoleBadgeClass(d.ecoleNom)}`}>
                  {d.ecoleNom} · {d.categorieLabel}
                </span>
              </div>
              <div className="bo-card-row">
                <span className="rej-reason">{d.motifRejet || '—'}</span>
              </div>
              <div className="bo-card-row" style={{ justifyContent: 'space-between' }}>
                <span className="mono">
                  {new Date(d.stageChangedAt).toLocaleDateString('fr-FR')}
                </span>
                {restoreButton(d)}
              </div>
            </div>
          ))}
        </div>
      )}

      {openId && (
        <DossierModal
          key={openId}
          id={openId}
          onClose={() => setOpenId(null)}
          onChanged={() => void refresh()}
        />
      )}
    </>
  );
}
