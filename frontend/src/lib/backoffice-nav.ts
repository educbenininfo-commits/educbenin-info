// Back-office navigation — single source of truth for both the desktop
// sidebar (BackofficeSidebar) and the mobile "Menu" sheet
// (BackofficeBottomNav): one set of labels, never two maintained separately.
// Real routes are prefixed with /admin.
import {
  Activity,
  BarChart3,
  Banknote,
  FolderOpen,
  FolderX,
  GraduationCap,
  Inbox,
  LayoutGrid,
  Lightbulb,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { ModuleKey, ModulePermissions, PermLevel } from './admin-team-api';

export interface NavViewer {
  role: 'ADMIN' | 'SUPERADMIN';
  modulePermissions?: ModulePermissions | null;
}

const LEVEL_RANK: Record<PermLevel, number> = { none: 0, read: 1, manage: 2 };

/** Display-only mirror of the server check (require-dossier-permission.ts, require-module-permission.ts). */
export function canOnModule(
  viewer: NavViewer,
  module: ModuleKey,
  level: 'read' | 'manage',
): boolean {
  if (viewer.role === 'SUPERADMIN') return true;
  return LEVEL_RANK[viewer.modulePermissions?.[module] ?? 'none'] >= LEVEL_RANK[level];
}

export function visibleNav(viewer: NavViewer): BackofficeNavItem[] {
  return BACKOFFICE_NAV.filter(
    (item) =>
      (!item.superadminOnly || viewer.role === 'SUPERADMIN') &&
      (!item.module || canOnModule(viewer, item.module, 'read')),
  );
}

/** False for a menu screen the member cannot open, when reached by its address. */
export function isScreenAllowed(viewer: NavViewer, pathname: string): boolean {
  const item = BACKOFFICE_NAV.find((i) => i.href === pathname);
  return !item || visibleNav(viewer).includes(item);
}

export interface BackofficeNavItem {
  key: string;
  href: string;
  icon: LucideIcon;
  label: string;
  /** Sidebar group heading; items without one sit above the first group. */
  section?: 'Dossiers' | 'Messages' | 'Pilotage' | 'Contenu du site' | 'Administration';
  /** Hidden from ADMIN — only SUPERADMIN sees this item (e.g. Connexions). */
  superadminOnly?: boolean;
  /** Hidden from an ADMIN whose level on this module is "none" (the API refuses it anyway). */
  module?: ModuleKey;
}

// Ordered by how often the team uses each screen: daily case work first
// (dossiers, then incoming messages), then periodic monitoring
// (statistiques), then rarely-edited site content, and account/team
// administration last.
export const BACKOFFICE_NAV: BackofficeNavItem[] = [
  { key: 'dashboard', href: '/admin/tableau-de-bord', icon: LayoutGrid, label: 'Tableau de bord' },
  {
    key: 'dossiers',
    href: '/admin/dossiers',
    icon: FolderOpen,
    label: 'Dossiers',
    section: 'Dossiers',
    module: 'dossiers',
  },
  {
    key: 'rejetes',
    href: '/admin/dossiers-rejetes',
    icon: FolderX,
    label: 'Dossiers rejetés',
    section: 'Dossiers',
    module: 'dossiersRejetes',
  },
  {
    key: 'contact',
    href: '/admin/contact',
    icon: Inbox,
    label: 'Contact & messages',
    section: 'Messages',
  },
  {
    key: 'suggestions',
    href: '/admin/suggestions',
    icon: Lightbulb,
    label: 'Suggestions',
    section: 'Messages',
  },
  {
    key: 'statistiques',
    href: '/admin/statistiques',
    icon: BarChart3,
    label: 'Statistiques',
    section: 'Pilotage',
  },
  {
    key: 'ecole-whatsapp',
    href: '/admin/ecole-whatsapp',
    icon: GraduationCap,
    label: 'École & WhatsApp',
    section: 'Contenu du site',
    module: 'specialites',
  },
  {
    key: 'tarifs',
    href: '/admin/tarifs',
    icon: Banknote,
    label: 'Tarifs',
    section: 'Contenu du site',
    module: 'tarifs',
  },
  {
    key: 'comptes',
    href: '/admin/comptes-admin',
    icon: Users,
    label: 'Comptes admin & rôles',
    section: 'Administration',
    module: 'comptesAdmin',
  },
  {
    key: 'connexions',
    href: '/admin/connexions',
    icon: Activity,
    label: 'Connexions',
    section: 'Administration',
    superadminOnly: true,
  },
  {
    key: 'parametres',
    href: '/admin/parametres',
    icon: Settings,
    label: 'Paramètres',
    section: 'Administration',
  },
];
