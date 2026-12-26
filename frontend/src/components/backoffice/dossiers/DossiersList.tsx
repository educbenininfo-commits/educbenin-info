// frontend/src/components/backoffice/dossiers/DossiersList.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { dossierView, inView, isLate, type DossierView } from '@/lib/dossier-queue';
import { Notice } from '@/components/ui/Notice';
import { useApi } from '@/lib/useApi';
import { markDossiersNotificationsRead } from '@/lib/useDossiersUnreadCount';
import {
  DOSSIER_FILTERS,
  STAGE_NAMES,
  initials,
  pillClass,
  displayName,
  programmeLabel,
  formatElapsed,
  matchesDossierSearch,
  type DossierListItem,
} from '@/lib/dossiers-data';
import { ecoleBadgeClass } from '@/lib/ecole-display';
import { ListGridToggle, type ViewMode } from '@/components/backoffice/ListGridToggle';
import { DossierModal } from './DossierModal';
import { ChevronRight, Clock, FileCheck2, Inbox, PenLine } from 'lucide-react';
import { StatCard } from '@/components/backoffice/StatCard';
import { DateRangeFilter } from '@/components/backoffice/DateRangeFilter';
import { DATE_RANGE_LABELS, inDateRange, type DateRangePreset } from '@/lib/date-range';

interface DossiersResponse {
  items: DossierListItem[];
  counts: Record<string, number>;
  ecoles: { id: string; nom: string }[];
  ecoleCounts: Record<string, number>;
}

const QUEUE_FILTERS = [
  { view: 'a-traiter', kpi: 'aTraiter', label: 'À traiter' },
  { view: 'en-retard', kpi: 'enRetard', label: 'En retard' },
  { view: 'incomplets', kpi: 'incomplets', label: 'Incomplets' },
] as const;

export function DossiersList() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q') ?? '';
  // The dashboard opens this screen on a precise view (?vue=) or dossier
  // (?ouvrir=), also when the screen is already mounted.
  const router = useRouter();
  const vue = searchParams.get('vue');
  const ouvrir = searchParams.get('ouvrir');
  const [filter, setFilter] = useState<DossierView>(dossierView(vue));
  useEffect(() => setFilter(dossierView(vue)), [vue]);
  const [ecoleId, setEcoleId] = useState('all');
  const [period, setPeriod] = useState<DateRangePreset>('all');
  const [view, setView] = useState<ViewMode>('list');
  const [openId, setOpenId] = useState<string | null>(ouvrir);
  useEffect(() => {
    if (ouvrir) setOpenId(ouvrir);
  }, [ouvrir]);
  function closeDossier() {
    setOpenId(null);
    // Otherwise a reload would open it again.
    if (ouvrir) router.replace('/admin/dossiers', { scroll: false });
  }

  // One request for every open dossier (stages 1-5, all schools); the
  // période, école and étape filters — and every counter/KPI — are then
  // computed client-side from the same set, so they always agree with each
  // other. useApi caches per URL, so coming back to this screen is instant.
  const { data, loading, error, refresh } = useApi<DossiersResponse>(
    '/api/admin/dossiers?stage=all&ecoleId=all',
  );
  const ecoles = data?.ecoles ?? [];

  // Clears the "Dossiers" nav badge — the admin is looking at the list now.
  useEffect(() => {
    markDossiersNotificationsRead();
  }, []);

  const inPeriod = (data?.items ?? []).filter((d) => inDateRange(d.createdAt, period));
  const inEcole = inPeriod.filter((d) => ecoleId === 'all' || d.ecoleId === ecoleId);
  const visibleItems = inEcole.filter((d) => inView(d, filter) && matchesDossierSearch(d, query));

  const counts: Record<string, number> = { all: inEcole.length };
  for (const d of inEcole) counts[String(d.stage)] = (counts[String(d.stage)] ?? 0) + 1;
  const ecoleCounts: Record<string, number> = { all: inPeriod.length };
  for (const d of inPeriod) ecoleCounts[d.ecoleId] = (ecoleCounts[d.ecoleId] ?? 0) + 1;

  const kpi = {
    deposes: inEcole.filter((d) => d.stage === 5).length,
    aTraiter: inEcole.filter((d) => inView(d, 'a-traiter')).length,
    enRetard: inEcole.filter((d) => isLate(d)).length,
    incomplets: inEcole.filter((d) => inView(d, 'incomplets')).length,
  };
  function showAll() {
    setFilter('all');
    setEcoleId('all');
    setPeriod('all');
    if (query || vue) router.replace('/admin/dossiers', { scroll: false });
  }
  const dash = !data;
  const v = (n: number) => (dash ? '—' : n);

  const openOnKey = (id: string) => (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    setOpenId(id);
  };

  return (
    <>
      <div className="bo-page-head">
        <div>
          <h3 className="bo-h1">Dossiers</h3>
          <div className="bo-sub">
            Filtrez par période, école et étape, puis cliquez sur un dossier pour l&rsquo;ouvrir.
          </div>
        </div>
        <div className="bo-head-actions">
          <DateRangeFilter value={period} onChange={setPeriod} />
        </div>
      </div>

      <div className="stat-grid kpi-4">
        <StatCard
          label="À traiter"
          value={v(kpi.aTraiter)}
          icon={Inbox}
          caption={DATE_RANGE_LABELS[period]}
          onClick={() => setFilter('a-traiter')}
        />
        <StatCard
          label="En retard"
          value={v(kpi.enRetard)}
          icon={Clock}
          chip="danger"
          caption="Plus de 5 jours sans mouvement"
          onClick={() => setFilter('en-retard')}
        />
        <StatCard
          label="Incomplets"
          value={v(kpi.incomplets)}
          icon={PenLine}
          chip="warning"
          caption="Correction attendue du candidat"
          onClick={() => setFilter('incomplets')}
        />
        <StatCard
          label="Traités"
          value={v(kpi.deposes)}
          icon={FileCheck2}
          chip="success"
          caption="Déposés avec succès"
          onClick={() => setFilter(5)}
        />
      </div>

      {/* Phone: two menus instead of eleven wrapped buttons. */}
      <div className="df-menus">
        <div className="field">
          <label htmlFor="df-ecole">École</label>
          <select id="df-ecole" value={ecoleId} onChange={(e) => setEcoleId(e.target.value)}>
            <option value="all">Toutes ({ecoleCounts.all ?? 0})</option>
            {ecoles.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nom} ({ecoleCounts[e.id] ?? 0})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="df-statut">Statut</label>
          <select
            id="df-statut"
            value={String(filter)}
            onChange={(e) => setFilter(dossierView(e.target.value))}
          >
            <option value="all">Tous ({counts.all ?? 0})</option>
            <optgroup label="À suivre">
              {QUEUE_FILTERS.map((q) => (
                <option key={q.view} value={q.view}>
                  {q.label} ({kpi[q.kpi]})
                </option>
              ))}
            </optgroup>
            <optgroup label="Étapes">
              {DOSSIER_FILTERS.filter((f) => f.stage !== 'all').map((f) => (
                <option key={f.stage} value={f.stage}>
                  {f.label} ({counts[String(f.stage)] ?? 0})
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      <div className="list-toolbar df-wide">
        <div className="dossier-filters" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`df-chip${ecoleId === 'all' ? ' on' : ''}`}
            onClick={() => setEcoleId('all')}
          >
            Toutes les écoles
            <span className="cnt">{ecoleCounts.all ?? 0}</span>
          </button>
          {ecoles.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`df-chip${ecoleId === e.id ? ' on' : ''}`}
              onClick={() => setEcoleId(e.id)}
            >
              {e.nom}
              <span className="cnt">{ecoleCounts[e.id] ?? 0}</span>
            </button>
          ))}
        </div>
        <ListGridToggle mode={view} onChange={setView} />
      </div>

      <div className="dossier-filters df-wide">
        {QUEUE_FILTERS.map((q) => (
          <button
            key={q.view}
            type="button"
            className={`df-chip${filter === q.view ? ' on' : ''}`}
            onClick={() => setFilter(q.view)}
          >
            {q.label}
            <span className="cnt">{kpi[q.kpi]}</span>
          </button>
        ))}
        {DOSSIER_FILTERS.map((f) => (
          <button
            key={f.stage}
            type="button"
            className={`df-chip${filter === f.stage ? ' on' : ''}`}
            onClick={() => setFilter(f.stage)}
          >
            {f.label}
            <span className="cnt">{counts[String(f.stage)] ?? 0}</span>
          </button>
        ))}
      </div>

      {error && (
        <Notice tone="error">
          {data
            ? 'Mise à jour impossible : vous voyez la dernière liste connue.'
            : 'La liste ne se charge pas. Vérifiez votre connexion.'}{' '}
          <button type="button" className="link-btn" onClick={() => void refresh()}>
            Réessayer
          </button>
        </Notice>
      )}

      {!data && error ? null : loading && !data ? (
        <div className="dossier-empty">Chargement…</div>
      ) : visibleItems.length === 0 ? (
        <div className="dossier-empty">
          <p>
            {query
              ? 'Aucun dossier ne correspond à cette recherche.'
              : (data?.items.length ?? 0) === 0
                ? 'Aucune demande pour le moment. Elles arriveront ici dès leur envoi.'
                : 'Aucun dossier pour ces filtres.'}
          </p>
          {(data?.items.length ?? 0) > 0 && (
            <button type="button" className="btn btn-outline btn-sm" onClick={showAll}>
              Voir tous les dossiers
            </button>
          )}
        </div>
      ) : view === 'list' ? (
        <div className="dossier-list">
          {visibleItems.map((d) => (
            <div
              key={d.id}
              className="d-row"
              role="button"
              tabIndex={0}
              onClick={() => setOpenId(d.id)}
              onKeyDown={openOnKey(d.id)}
            >
              <div className="top">
                <div className="avatar" style={{ width: 26, height: 26, fontSize: 11 }}>
                  {initials(displayName(d.nom, d.prenom))}
                </div>
                <div>
                  <div className="name">{displayName(d.nom, d.prenom)}</div>
                  <div className="spec">
                    {programmeLabel(d)} · {d.reference}
                  </div>
                </div>
              </div>
              <div className="meta">
                {d.correctionRequestedAt && (
                  <span
                    className="pill"
                    style={{ background: 'var(--prod-warning-tint)', color: 'var(--prod-warning)' }}
                    title="Une correction a été demandée au candidat — en attente de sa mise à jour."
                  >
                    Correction attendue
                  </span>
                )}
                <span className={`badge-ecole ${ecoleBadgeClass(d.ecoleNom)}`}>
                  {d.ecoleNom} · {d.categorieLabel}
                </span>
                <span className={`pill ${pillClass(d.stage)}`}>{STAGE_NAMES[d.stage]}</span>
                <span className="days">{formatElapsed(d.stage, d.stageChangedAt)}</span>
                <ChevronRight size={17} className="chev" aria-hidden="true" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bo-grid">
          {visibleItems.map((d) => (
            <div
              key={d.id}
              className="bo-card"
              role="button"
              tabIndex={0}
              onClick={() => setOpenId(d.id)}
              onKeyDown={openOnKey(d.id)}
            >
              <div className="bo-card-title">{displayName(d.nom, d.prenom)}</div>
              <div className="bo-card-row">
                <span>{programmeLabel(d)}</span>
                <span className="mono">{d.reference}</span>
              </div>
              <div className="bo-card-badges">
                <span className={`badge-ecole ${ecoleBadgeClass(d.ecoleNom)}`}>
                  {d.ecoleNom} · {d.categorieLabel}
                </span>
                <span className={`pill ${pillClass(d.stage)}`}>{STAGE_NAMES[d.stage]}</span>
                {d.correctionRequestedAt && (
                  <span
                    className="pill"
                    style={{ background: 'var(--prod-warning-tint)', color: 'var(--prod-warning)' }}
                  >
                    Correction attendue
                  </span>
                )}
              </div>
              <div className="bo-card-row">
                <span>{formatElapsed(d.stage, d.stageChangedAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {openId && (
        <DossierModal
          key={openId}
          id={openId}
          onClose={closeDossier}
          onChanged={() => void refresh()}
        />
      )}
    </>
  );
}
