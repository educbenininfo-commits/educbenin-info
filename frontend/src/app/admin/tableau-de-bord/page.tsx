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
import { isLate, lateDays, type QueueCounts } from '@/lib/dossier-queue';
import { ecoleBadgeClass } from '@/lib/ecole-display';
import { StatCard } from '@/components/backoffice/StatCard';
import { Notice } from '@/components/ui/Notice';
import { useBackofficeAdmin } from '@/contexts/BackofficeAdminContext';
import { canOnModule } from '@/lib/backoffice-nav';
import { fetchMaintenanceState, setMaintenanceMode } from '@/lib/admin-maintenance-api';
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  Banknote,
  ChevronRight,
  Clock,
  FileCheck2,
  FileClock,
  FileSearch,
  FileX2,
  Hourglass,
  Inbox,
  PenLine,
  PieChart,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

interface QueueRow {
  id: string;
  reference: string;
  nom: string;
  prenom: string;
  stage: number;
  stageChangedAt: string;
  correctionRequestedAt: string | null;
  ecoleNom: string;
  categorieLabel: string;
}
interface ActivityEvent {
  dossierId: string;
  reference: string;
  label: string;
  at: string;
  /** Name of the team member, null when the candidate did it. */
  par: string | null;
}
interface SummaryResponse {
  kpis: Record<string, number>;
  queue: QueueCounts;
  aTraiter: QueueRow[];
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
  'Mobile Money': 'var(--prod-primary)',
  Espèces: 'var(--prod-gold)',
  Virement: 'var(--prod-success)',
  'Non renseigné': 'var(--prod-ink-faint)',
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

const headline = (n: number) =>
  n === 0 ? 'Aucun dossier à traiter' : `${n} dossier${n > 1 ? 's' : ''} à traiter`;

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
  const {
    data: summary,

    error,
    refresh,
  } = useApi<SummaryResponse>('/api/admin/dossiers/summary', {
    skip: !canReadDossiers,
  });
  const finance = summary?.finance;
  const queue = summary?.queue;
  const oldest = summary?.aTraiter[0];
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
                href={`/admin/dossiers?ouvrir=${d.id}`}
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
          <h3 className="bo-h1">Tableau de bord</h3>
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
          {error && (
            <Notice tone="error">
              {summary
                ? 'Mise à jour impossible : vous voyez les derniers chiffres connus.'
                : 'Les dossiers ne se chargent pas. Vérifiez votre connexion.'}{' '}
              <button type="button" className="link-btn" onClick={() => void refresh()}>
                Réessayer
              </button>
            </Notice>
          )}

          <section className="banner dash-banner">
            <div className="grow">
              <div className="cap-title">Bonjour {firstName}</div>
              <h2>{queue ? headline(queue.aTraiter) : 'Chargement de vos dossiers…'}</h2>
              <p>
                {queue &&
                  (queue.enRetard > 0
                    ? `${queue.enRetard} sans mouvement depuis plus de 5 jours.`
                    : 'Aucun retard.')}
              </p>
            </div>
            {oldest && (
              <Link href={`/admin/dossiers?ouvrir=${oldest.id}`} className="btn btn-primary">
                Traiter le plus ancien <ArrowRight size={17} />
              </Link>
            )}
          </section>

          <div className="stat-grid kpi-4">
            <StatCard
              label="À traiter"
              value={queue?.aTraiter ?? '—'}
              icon={Inbox}
              caption="À vous de jouer"
              href="/admin/dossiers?vue=a-traiter"
            />
            <StatCard
              label="En retard"
              value={queue?.enRetard ?? '—'}
              icon={Clock}
              chip="danger"
              caption="Plus de 5 jours sans mouvement"
              href="/admin/dossiers?vue=en-retard"
            />
            <StatCard
              label="Incomplets"
              value={queue?.incomplets ?? '—'}
              icon={PenLine}
              chip="warning"
              caption="Correction attendue du candidat"
              href="/admin/dossiers?vue=incomplets"
            />
            <StatCard
              label="Traités"
              value={queue?.traites ?? '—'}
              icon={FileCheck2}
              chip="success"
              caption="Déposés avec succès"
              href="/admin/dossiers?vue=5"
            />
          </div>

          <div className="two-col" style={{ marginTop: 22 }}>
            <div className="panel">
              <h3>À traiter en premier</h3>
              <div className="sub">Les plus anciens d&rsquo;abord</div>
              {!summary ? (
                <p className="hint">{error ? 'Non chargé.' : 'Chargement…'}</p>
              ) : summary.aTraiter.length === 0 ? (
                <div className="empty-state">
                  <div className="tile">
                    <Inbox size={20} />
                  </div>
                  <strong>Tout est à jour</strong>
                  Les prochaines demandes arriveront ici.
                </div>
              ) : (
                <>
                  {summary.aTraiter.slice(0, 6).map((d) => (
                    <Link key={d.id} href={`/admin/dossiers?ouvrir=${d.id}`} className="q-row">
                      <span className="grow">
                        <strong>{displayName(d.nom, d.prenom)}</strong>
                        <span className="hint">
                          {d.reference}, {STAGE_NAMES[d.stage]?.toLowerCase()}
                        </span>
                      </span>
                      <span className={`badge-ecole ${ecoleBadgeClass(d.ecoleNom)}`}>
                        {d.ecoleNom} · {d.categorieLabel}
                      </span>
                      {isLate(d) && <span className="pill danger">{lateDays(d)} j de retard</span>}
                      <ChevronRight size={17} aria-hidden="true" />
                    </Link>
                  ))}
                  {summary.aTraiter.length > 6 && (
                    <Link
                      href="/admin/dossiers?vue=a-traiter"
                      className="btn btn-outline btn-block"
                    >
                      Voir les {summary.queue.aTraiter} dossiers à traiter
                    </Link>
                  )}
                </>
              )}
            </div>
            <div className="panel">
              <h3>Activité récente</h3>
              <div className="sub">Candidats et équipe</div>
              {!summary ? (
                <p className="hint">{error ? 'Non chargé.' : 'Chargement…'}</p>
              ) : summary.activiteRecente.length === 0 ? (
                <div className="empty-state">
                  <div className="tile">
                    <Activity size={20} />
                  </div>
                  <strong>Pas encore d&rsquo;activité</strong>
                  Les actions sur les dossiers s&rsquo;afficheront ici.
                </div>
              ) : (
                summary.activiteRecente.map((a, i) => (
                  <Link
                    key={`${a.dossierId}-${i}`}
                    href={`/admin/dossiers?ouvrir=${a.dossierId}`}
                    className="q-row"
                  >
                    <span className="grow">
                      {a.label}
                      <span className="hint">
                        {a.par ?? 'Candidat'}, {formatRelativeTime(a.at)}
                      </span>
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>

          <div className="dash-kpis" style={{ marginTop: 26 }}>
            <div id="kpiBlockGeneral">
              <div className="section-lbl" style={{ marginTop: 0 }}>
                Tous les dossiers par étape
              </div>
              <div className="stat-grid kpi-6">
                {KPI_DEFS.filter((k) => k.key !== '0' || canReadRejetes).map((k) => (
                  <StatCard
                    key={k.key}
                    label={k.l}
                    icon={k.icon}
                    chip={k.chip}
                    value={summary ? (summary.kpis[k.key] ?? 0) : '—'}
                    href={
                      k.key === '0' ? '/admin/dossiers-rejetes' : `/admin/dossiers?vue=${k.key}`
                    }
                  />
                ))}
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
                <p className="hint">{error ? 'Non chargé.' : 'Chargement…'}</p>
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
