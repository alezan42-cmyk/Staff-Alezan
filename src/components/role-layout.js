// Briques communes aux pages de rôle. Chaque rôle compose sa propre page avec ces éléments,
// mais reste libre d'avoir une structure différente (voir src/roles/*.js).

export function roleSection({ title, subtitle = '', actions = '', body = '', className = '' }) {
  return `<section class="card role-section ${className}"><header class="role-section-head"><div><h3>${title}</h3>${subtitle ? `<p class="subheading">${subtitle}</p>` : ''}</div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</header>${body}</section>`;
}

export function summaryPills(items) {
  return `<ul class="summary-pills">${items.map(([value, label, tone = '']) => `<li class="${tone}"><strong>${value}</strong><span>${label}</span></li>`).join('')}</ul>`;
}
