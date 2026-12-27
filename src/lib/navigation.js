import { NAV_GROUPS, VIEW_ICONS, ROLE_ICONS } from '../config/navigation.config.js';

export const roleIcon = role => ROLE_ICONS[role?.slug] || 'star';

// Groupes prêts à afficher : [{ label, items: [{ view, label, icon }] }]. Un groupe vide n'apparaît pas.
export function navGroups({ roles, otherRoles = [], isWebDeveloper }) {
  return NAV_GROUPS.map(group => ({
    label: group.label,
    items: [...group.items, ...(isWebDeveloper ? group.webDeveloper || [] : [])].flatMap(item => item.startsWith('@')
      ? (item === '@roles' ? roles : otherRoles).map(role => ({ view: `role:${role.id}`, label: role.name, icon: roleIcon(role) }))
      : [{ view: item, label: item, icon: VIEW_ICONS[item] }])
  })).filter(group => group.items.length);
}

// Une page de détail garde son entrée de menu allumée (un outil ouvert → « Outils »).
export const isCurrent = (view, active) => view === active || (view === 'Outils' && active.startsWith('tool:'));
