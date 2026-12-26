// frontend/src/app/admin/tableau-de-bord/page.tsx
'use client';

// Écran Tableau de bord — docs/design-reference/DESIGN-SPEC.md, section
// "9. Tableau de bord". #kpiBlockGeneral, "en attente" and "activité
// récente" are now real (see Task 24 of
// docs/superpowers/plans/2026-09-03-dossiers-backend.md for why this page
// is a client component rather than the spec's original server-component
// suggestion). #kpiBlockFinance and the chart/payment-breakdown panels are
// computed from each dossier's payment fields (lib/server/dossiers/finance.ts);
// the spec's figures (§2/§10) were example values only.

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useApi } from '@/lib/useApi';
import { useLiveVisitors } from '@/lib/useLiveVisitors';
import { FinanceChart } from '@/components/backoffice/FinanceChart';
import { fmtF2 } from '@/lib/format';
import {
  STAGE_NAMES,
  pillClass,
  displayName,
  formatRelativeTime,
  matchesDossierSearch,
  type DossierListItem,
} from '@/lib/dossiers-data';
import { SPECIALTIES } from '@/lib/specialties';
import type { TeamResponse } from '@/lib/admin-team-api';
import type { TarifsResponse, TarifBaremeRow } from '@/lib/admin-tarifs-api';
import { useBackofficeAdmin } from '@/contexts/BackofficeAdminContext';
import { canOnModule } from '@/lib/backoffice-nav';
import { fetchMaintenanceState, setMaintenanceMode } from '@/lib/admin-maintenance-api';
import {
  Activity,
  BadgeCheck,
  Banknote,
  Clock,
  FileCheck2,
  FileClock,
  FileSearch,
  FileX2,
  Hourglass,
  Inbox,
  PieChart,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

interface EnAttenteRow {
  id: string;
  reference: string;
  nom: string;
  prenom: string;
  stage: number;
  stageChangedAt: string;
}
interface ActivityEvent {
  dossierId: string;
  reference: string;
  label: string;
  at: string;
}
interface SummaryResponse {
  kpis: Record<string, number>;
  enAttente: EnAttenteRow[];
  activiteRecente: ActivityEvent[];
  finance?: FinanceSummary;
}

const KPI_DEFS: { key: string; l: string; icon: LucideIcon; chip: string }[] = [
  { key: '1', l: 'En cours de traitement', icon: FileSearch, chip: '' },
  { key: '2', l: 'Authentifi\u00ADcation du diplôme', icon: BadgeCheck, chip: 'violet' },
  { key: '3', l: 'Inscription en ligne', icon: FileClock, chip: 'warning' },
  { key: '4', l: 'Dépôt en cours', icon: Hourglass, chip: 'gold' },
  { key: '5', l: 'Déposés avec succès', icon: FileCheck2, chip: 'success' },
  { key: '0', l: 'Rejetés', icon: FileX2, chip: 'danger' },
];

// Suivi financier — computed server-side from each dossier's payment fields
// (lib/server/dossiers/finance.ts), returned by /api/admin/dossiers/summary.
interface FinanceSummary {
  totalFacture: number;
  totalEncaisse: number;
  reste: number;
  months: { label: string; facture: number; encaisse: number }[];
  moyens: { label: string; montant: number; pct: number }[];
}

const MOYEN_COLORS: Record<string, string> = {
  'Mobile Money': '#1d4ed8',
  Espèces: '#d97706',
  Virement: '#94a3b8',
  'Non renseigné': '#cbd5e1',
};

interface DossiersResponse {
  items: DossierListItem[];
  counts: Record<string, number>;
}

function tarifPrixLabel(b: TarifBaremeRow): string {
  if (b.mode === 'unique') return b.montantUnique != null ? fmtF2(b.montantUnique) : '—';
  const n = b.montants ? Object.keys(b.montants).length : 0;
  return `Personnalisé (${n} catégorie${n > 1 ? 's' : ''})`;
}

export default function TableauDeBordPage() {
  const searchParams = useSearchParams();
  const rawQuery = searchParams.get('q') ?? '';
  const query = rawQuery.trim().toLowerCase();

  // "Mode maintenance" toggle — SUPERADMIN only (see
  // /api/admin/maintenance's own comment for why this bypasses the regular
  // per-module permission grid). Rewritten in front of every public page by
  // middleware.ts, in production only.
  const viewer = useBackofficeAdmin();
  const { role, email } = viewer;
  const canReadDossiers = canOnModule(viewer, 'dossiers', 'read');
  const canReadRejetes = canOnModule(viewer, 'dossiersRejetes', 'read');
  const live = useLiveVisitors();
  const firstName = email.split('@')[0];
  const isSuperadmin = role === 'SUPERADMIN';
  const [maintenance, setMaintenance] = useState<boolean | null>(null);
  const [maintenanceConfirm, setMaintenanceConfirm] = useState(false);
  const [maintenanceBusy, setMaintenanceBusy] = useState(false);
  const [maintenanceError, setMaintenanceError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSuperadmin) return;
    let cancelled = false;
    void fetchMaintenanceState().then((res) => {
      if (!cancelled) setMaintenance(res.enabled);
    });
    return () => {
      cancelled = true;
    };
  }, [isSuperadmin]);

  async function toggleMaintenance() {
    setMaintenanceBusy(true);
    setMaintenanceError(null);
    try {
      const res = await setMaintenanceMode(!maintenance);
      setMaintenance(res.enabled);
      setMaintenanceConfirm(false);
    } catch {
      setMaintenanceError('Impossible de changer le mode maintenance.');
    } finally {
      setMaintenanceBusy(false);
    }
  }

  // useApi's cache is shared by URL — these two calls hit the exact same
  // cache entries DossiersList/RejectedDossiersList use, so searching from
  // here after having just visited Dossiers (or vice versa) is instant.
  const { data: summary, loading } = useApi<SummaryResponse>('/api/admin/dossiers/summary', {
    skip: !canReadDossiers,
  });
  const finance = summary?.finance;
  const money = (n: number | undefined) => (n === undefined ? '—' : fmtF2(n));

  // Global search — the Tableau de bord's search box is the one entry point
  // that searches EVERY back-office section at once (à la recherche
  // Réglages iPhone), unlike every other page which only filters its own
  // list. Dossiers are fetched on demand (skipped while no query is active);
  // the other sections are already in-memory arrays, filtered client-side.
  const { data: dossiersRes, loading: dossiersLoading } = useApi<DossiersResponse>(
    '/api/admin/dossiers?stage=all',
    { skip: !query || !canReadDossiers },
  );
  const { data: rejetesRes, loading: rejetesLoading } = useApi<DossiersResponse>(
    '/api/admin/dossiers?stage=0',
    { skip: !query || !canReadRejetes },
  );
  // 403s silently for a plain ADMIN (Comptes admin is SUPERADMIN-only) — the
  // hook just resolves to `data: null`, so this section of the search simply
  // stays empty for them rather than crashing the page.
  const { data: teamRes } = useApi<TeamResponse>('/api/admin/team', { skip: !query });
  const { data: tarifsRes } = useApi<TarifsResponse>('/api/admin/tarifs', { skip: !query });

  if (query) {
    const matchingDossiers = (dossiersRes?.items ?? []).filter((d) =>
      matchesDossierSearch(d, query),
    );
    const matchingRejetes = (rejetesRes?.items ?? []).filter((d) => matchesDossierSearch(d, query));
    const matchingSpecialites = SPECIALTIES.filter(
      (s) =>
        s.name.toLowerCase().includes(query) ||
        s.salle.toLowerCase().includes(query) ||
        s.date.includes(query),
    );
    const matchingTarifs = (tarifsRes?.history ?? []).filter(
      (h) =>
        tarifPrixLabel(h).toLowerCase().includes(query) ||
        new Date(h.effectiveFrom).toLocaleDateString('fr-FR').includes(query) ||
        (h.regleSpecialitesAdditionnelles ?? '').toLowerCase().includes(query) ||
        h.statut.toLowerCase().includes(query),
    );
    const matchingMembers = (teamRes?.members ?? []).filter(
      (m) => m.email.toLowerCase().includes(query) || (m.name ?? '').toLowerCase().includes(query),
    );

    const qs = `?q=${encodeURIComponent(rawQuery)}`;
    const searching = (dossiersLoading && !dossiersRes) || (rejetesLoading && !rejetesRes);
    const nothingFound =
      !searching &&
      matchingDossiers.length === 0 &&
      matchingRejetes.length === 0 &&
      matchingSpecialites.length === 0 &&
      matchingTarifs.length === 0 &&
      matchingMembers.length === 0;

    return (
      <>
        <h3 className="bo-h1">Résultats pour «&nbsp;{rawQuery}&nbsp;»</h3>
        <div className="bo-sub">Recherche dans tout le back-office.</div>

        {searching && (
          <p className="hint" style={{ marginTop: 16 }}>
            Recherche en cours…
          </p>
        )}
        {nothingFound && (
          <p className="hint" style={{ marginTop: 16 }}>
            Aucun résultat dans Dossiers, Dossiers rejetés, École &amp; WhatsApp, Tarifs ou Comptes
            admin.
          </p>
        )}

        {matchingDossiers.length > 0 && (
          <div className="panel" style={{ marginTop: 18 }}>
            <h3>Dossiers ({matchingDossiers.length})</h3>
            {matchingDossiers.map((d) => (
              <Link
                key={d.id}
                href={`/admin/dossiers${qs}`}
                className="alert-row"
                style={{ display: 'flex' }}
              >
                <span>
                  {d.reference} · {displayName(d.nom, d.prenom)}
                </span>
                <span className={`pill ${pillClass(d.stage)}`}>{STAGE_NAMES[d.stage]}</span>
              </Link>
            ))}
          </div>
        )}

        {matchingRejetes.length > 0 && (
          <div className="panel" style={{ marginTop: 18 }}>
            <h3>Dossiers rejetés ({matchingRejetes.length})</h3>
            {matchingRejetes.map((d) => (
              <Link
                key={d.id}
                href={`/admin/dossiers-rejetes${qs}`}
                className="alert-row"
                style={{ display: 'flex' }}
              >
                <span>
                  {d.reference} · {displayName(d.nom, d.prenom)}
                </span>
                <span className="pill danger">{d.motifRejet || 'Rejeté'}</span>
              </Link>
            ))}
          </div>
        )}

        {matchingSpecialites.length > 0 && (
          <div className="panel" style={{ marginTop: 18 }}>
            <h3>École &amp; WhatsApp ({matchingSpecialites.length})</h3>
            {matchingSpecialites.map((s) => (
              <Link
                key={s.code}
                href={`/admin/ecole-whatsapp${qs}`}
                className="alert-row"
                style={{ display: 'flex' }}
              >
                <span>{s.name}</span>
                <span className="pill neutral">{s.salle}</span>
              </Link>
            ))}
          </div>
        )}

        {matchingTarifs.length > 0 && (
          <div className="panel" style={{ marginTop: 18 }}>
            <h3>Tarifs ({matchingTarifs.length})</h3>
            {matchingTarifs.map((h) => (
              <Link
                key={h.id}
                href={`/admin/tarifs${qs}`}
                className="alert-row"
                style={{ display: 'flex' }}
              >
                <span>
                  {tarifPrixLabel(h)} — en vigueur depuis{' '}
                  {new Date(h.effectiveFrom).toLocaleDateString('fr-FR')}
                </span>
                <span className={`pill ${h.statut === 'Actif' ? 'ok' : 'neutral'}`}>
                  {h.statut}
                </span>
              </Link>
            ))}
          </div>
        )}

        {matchingMembers.length > 0 && (
          <div className="panel" style={{ marginTop: 18 }}>
            <h3>Comptes admin &amp; rôles ({matchingMembers.length})</h3>
            {matchingMembers.map((m) => (
              <Link
                key={m.id}
                href={`/admin/comptes-admin${qs}`}
                className="alert-row"
                style={{ display: 'flex' }}
              >
                <span>{m.name ?? m.email}</span>
              </Link>
            ))}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div className="bo-page-head">
        <div>
          <h3 className="bo-h1">Ravi de vous revoir, {firstName}</h3>
          <div className="bo-sub">Le point sur les dossiers d&rsquo;accompagnement Educ Bénin.</div>
        </div>

        {isSuperadmin && (
          <div className="bo-head-actions">
            <Link href="/admin/statistiques" className="live-pill" title="Voir les statistiques">
              <span className="live-dot" aria-hidden="true" />
              {live == null ? '—' : live.live} en direct
            </Link>
            {maintenance !== null && (
              <span className={`pill ${maintenance ? 'danger' : 'ok'}`}>
                {maintenance ? 'Site en maintenance' : 'Site en ligne'}
              </span>
            )}
            {maintenanceConfirm ? (
              <>
                <span className="hint">
                  {maintenance
                    ? 'Remettre le site en ligne ?'
                    : 'Mettre le site public en maintenance ?'}
                </span>
                <button
                  type="button"
                  className={`btn btn-sm ${maintenance ? 'btn-outline' : 'btn-danger-outline'}`}
                  disabled={maintenanceBusy}
                  onClick={() => void toggleMaintenance()}
                >
                  {maintenanceBusy ? 'Un instant…' : 'Confirmer'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={maintenanceBusy}
                  onClick={() => setMaintenanceConfirm(false)}
                >
                  Annuler
                </button>
              </>
            ) : (
              <button
                type="button"
                className={`btn btn-sm ${maintenance ? 'btn-outline' : 'btn-danger-outline'}`}
                disabled={maintenance === null}
                onClick={() => setMaintenanceConfirm(true)}
              >
                {maintenance ? 'Désactiver le mode maintenance' : 'Activer le mode maintenance'}
              </button>
            )}
            {maintenanceError && <span className="err-msg">{maintenanceError}</span>}
          </div>
        )}
      </div>

      {canReadDossiers ? (
        <>
          <div className="dash-kpis">
            <div id="kpiBlockGeneral">
              <div className="section-lbl" style={{ marginTop: 0 }}>
                Vue d&rsquo;ensemble de tous les dossiers
              </div>
              <div className="stat-grid kpi-6">
                {KPI_DEFS.map((k) => {
                  const Icon = k.icon;
                  return (
                    <div key={k.key} className="stat-card">
                      <div className="top">
                        <span className="lbl">{k.l}</span>
                        <span className={`icon-chip ${k.chip}`}>
                          <Icon />
                        </span>
                      </div>
                      <div className="val">
                        {loading && !summary ? '—' : (summary?.kpis[k.key] ?? 0)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div id="kpiBlockFinance">
              <div className="section-lbl" style={{ marginTop: 0 }}>
                Suivi financier — interne, non visible du candidat
              </div>
              <div className="stat-grid">
                <div className="stat-card featured">
                  <div className="top">
                    <span className="lbl">Total facturé (6 mois)</span>
                    <span className="icon-chip">
                      <Banknote />
                    </span>
                  </div>
                  <div className="val">{money(finance?.totalFacture)}</div>
                </div>
                <div className="stat-card">
                  <div className="top">
                    <span className="lbl">Total encaissé</span>
                    <span className="icon-chip success">
                      <TrendingUp />
                    </span>
                  </div>
                  <div className="val">{money(finance?.totalEncaisse)}</div>
                </div>
                <div className="stat-card">
                  <div className="top">
                    <span className="lbl">Reste à payer (dossiers ouverts)</span>
                    <span className="icon-chip warning">
                      <Wallet />
                    </span>
                  </div>
                  <div className="val">{money(finance?.reste)}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="two-col" style={{ marginTop: 22 }}>
            <div className="panel">
              <h3>
                <span className="icon-chip">
                  <TrendingUp />
                </span>
                Évolution des encaissements
              </h3>
              <div className="sub">
                Facturé vs. encaissé, 6 derniers mois — survolez pour le détail
              </div>
              {finance ? (
                <FinanceChart months={finance.months} />
              ) : (
                <p className="hint">Chargement…</p>
              )}
            </div>
            <div className="panel">
              <h3>
                <span className="icon-chip gold">
                  <PieChart />
                </span>
                Répartition par moyen de paiement
              </h3>
              <div className="sub">Part de l&rsquo;encaissé, 6 derniers mois</div>
              <div>
                {(finance?.moyens ?? []).map((m) => (
                  <div key={m.label} className="paybar-row">
                    <div className="paybar-top">
                      <span className="lbl">
                        <span className="sw" style={{ background: MOYEN_COLORS[m.label] }} />
                        {m.label}
                      </span>
                      <span className="val">{m.pct}%</span>
                    </div>
                    <div className="paybar-track">
                      <div
                        className="paybar-fill"
                        style={{ width: `${m.pct}%`, background: MOYEN_COLORS[m.label] }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="two-col" style={{ marginTop: 22 }}>
            <div className="panel">
              <h3>
                <span className="icon-chip warning">
                  <Clock />
                </span>
                Dossiers en attente depuis plus de 5 jours
              </h3>
              <div className="sub">Nécessitent une action de l&rsquo;équipe</div>
              {(() => {
                if (loading && !summary) return <p className="hint">Chargement…</p>;
                const rows = summary?.enAttente ?? [];
                if (rows.length === 0) {
                  return (
                    <div className="empty-state">
                      <div className="tile">
                        <Inbox size={20} />
                      </div>
                      <strong>Rien en attente</strong>
                      Aucun dossier en attente depuis plus de 5 jours.
                    </div>
                  );
                }
                return rows.map((d) => (
                  <div key={d.id} className="alert-row">
                    <span>
                      {d.reference} · {displayName(d.nom, d.prenom)}
                    </span>
                    <span className={`pill ${pillClass(d.stage)}`}>{STAGE_NAMES[d.stage]}</span>
                  </div>
                ));
              })()}
            </div>
            <div className="panel">
              <h3>
                <span className="icon-chip violet">
                  <Activity />
                </span>
                Activité récente
              </h3>
              <div className="sub">Dernières actions du back-office</div>
              {(() => {
                if (loading && !summary) return <p className="hint">Chargement…</p>;
                const rows = summary?.activiteRecente ?? [];
                if (rows.length === 0) {
                  return (
                    <div className="empty-state">
                      <div className="tile">
                        <Activity size={20} />
                      </div>
                      <strong>Pas encore d&rsquo;activité</strong>
                      Les dernières actions de l&rsquo;équipe s&rsquo;afficheront ici.
                    </div>
                  );
                }
                return rows.map((a, i) => (
                  <div key={`${a.dossierId}-${i}`} className="alert-row">
                    <span>{a.label}</span>
                    <span className="pill neutral">{formatRelativeTime(a.at)}</span>
                  </div>
                ));
              })()}
            </div>
          </div>
        </>
      ) : (
        <div className="panel">
          <div className="empty-state">
            <div className="tile">
              <Inbox size={20} />
            </div>
            <strong>Accès aux dossiers non accordé</strong>
            Demandez à un super administrateur de vous donner accès aux dossiers.
          </div>
        </div>
      )}
    </>
  );
}
