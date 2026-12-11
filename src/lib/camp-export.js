// Exports du plan de camp : document imprimable (→ « Enregistrer en PDF ») et source LaTeX.
import { esc } from './escape-html.js';

const dateFmt = new Intl.DateTimeFormat('fr-BE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export const longDate = iso => dateFmt.format(new Date(`${iso}T12:00:00Z`));
const shortFmt = new Intl.DateTimeFormat('fr-BE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const shortDate = iso => shortFmt.format(new Date(`${iso}T12:00:00Z`));

const headcountText = h => `${h.chefs} chef${h.chefs > 1 ? 's' : ''} + ${h.stewards} intendant${h.stewards > 1 ? 's' : ''} + ${h.scouts} scout${h.scouts > 1 ? 's' : ''}${h.others ? ` + ${h.others} autre${h.others > 1 ? 's' : ''}` : ''} = ${h.total}${h.vegetarians ? ` · dont ${h.vegetarians} végé` : ''}`;

export function exportFileName(model, extension) {
  const base = String(model.plan?.title || 'plan-de-camp').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan-de-camp';
  return `${base}.${extension}`;
}

const printStyles = `
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{font:11px/1.4 "DM Sans",Arial,sans-serif;color:#17231d;margin:0}
h1{font-size:20px;margin:0 0 2px}h2{font-size:14px;margin:0 0 4px}h3{font-size:12px;margin:10px 0 3px}
.sub{color:#51605a;margin:0 0 10px}
.day{break-inside:avoid-page;margin:0 0 14px;padding-bottom:8px;border-bottom:1px solid #c9d4cd}
.day-head{display:flex;justify-content:space-between;gap:12px;align-items:baseline;border-bottom:2px solid #17231d;margin-bottom:6px}
.day-head h2{text-transform:capitalize}
.count{font-weight:600}
table{border-collapse:collapse;width:100%;margin:2px 0 6px}
th,td{border:1px solid #c9d4cd;padding:3px 6px;text-align:left;vertical-align:top}
th{background:#eef3ef;font-weight:600}
td.slot{width:16%;font-weight:600}
.qty{white-space:nowrap;text-align:right}
.note{color:#51605a;font-style:italic}
.recap{break-before:page}.cover{min-height:240mm}.cover-title{font-size:30px;margin-top:40mm}.cover-sub{font-size:14px}
.recap .day{border:0}
.cat{break-inside:avoid;margin:6px 0}
.cols{columns:2;column-gap:18px}
ul{margin:2px 0 0;padding-left:16px}
.contacts td{font-size:10px}
`;

function mealsTable(day) {
  const rows = day.slots.filter(s => s.meals.length).map(({ slot, meals }) => meals.map((meal, index) => `<tr>${index === 0 ? `<td class="slot" rowspan="${meals.length}">${esc(slot.label)}</td>` : ''}<td><strong>${esc(meal.title)}</strong> <span class="note">· ${meal.people} pers.${meal.notes ? ` · ${esc(meal.notes)}` : ''}</span>${meal.missingRecipe ? ' <span class="note">(recette supprimée)</span>' : ''}${meal.lines.length ? `<ul>${meal.lines.map(l => `<li>${esc(l.name)} : <strong>${esc(l.text)}</strong></li>`).join('')}</ul>` : ''}</td></tr>`).join('')).join('');
  return rows ? `<table>${rows}</table>` : '<p class="note">Aucun repas prévu.</p>';
}

function summaryBlocks(groups) {
  return groups.length ? `<div class="cols">${groups.map(g => `<div class="cat"><h3>${esc(g.category.label)}</h3><ul>${g.items.map(i => `<li>${esc(i.name)} : <strong>${esc(i.text)}</strong></li>`).join('')}</ul></div>`).join('')}</div>` : '<p class="note">Rien à acheter.</p>';
}

// Document HTML autonome, prêt à être imprimé (A4). `includePhones` : ajoute les téléphones des intendants.
const supplierText = s => [s?.name, s?.contact && `contact : ${s.contact}`].filter(Boolean).join(' · ');

export function campPrintHtml(model, { includePhones = false, staffName = '', categories = [] } = {}) {
  const { plan } = model;
  const people = model.responsibles?.length ? `<h3>Chefs responsables de l’intendance</h3><table class="contacts"><tr><th>Nom</th><th>Contact</th></tr>${model.responsibles.map(r => `<tr><td>${esc(r.name)}${r.totem ? ` (${esc(r.totem)})` : ''}</td><td>${includePhones ? esc(r.contact || '') : ''}</td></tr>`).join('')}</table>` : '';
  const supplierRows = categories.filter(c => plan.suppliers?.[c.id] && (plan.suppliers[c.id].name || plan.suppliers[c.id].contact));
  const suppliers = supplierRows.length ? `<h3>Fournisseurs</h3><table class="contacts"><tr><th>Catégorie</th><th>Fournisseur</th><th>Contact</th></tr>${supplierRows.map(c => `<tr><td>${esc(c.label)}</td><td>${esc(plan.suppliers[c.id].name || '')}</td><td>${esc(plan.suppliers[c.id].contact || '')}</td></tr>`).join('')}</table>` : '';
  const stewards = model.stewards.length ? `<h3>Intendants</h3><table class="contacts"><tr><th>Nom</th><th>Présence</th>${includePhones ? '<th>Téléphone</th>' : ''}</tr>${model.stewards.map(s => `<tr><td>${esc(s.name)}</td><td>${s.present_from || s.present_to ? `${s.present_from ? shortDate(s.present_from) : 'début'} → ${s.present_to ? shortDate(s.present_to) : 'fin'}` : 'tout le camp'}</td>${includePhones ? `<td>${esc(s.phone || '')}</td>` : ''}</tr>`).join('')}</table>` : '';
  const days = model.days.map(day => `<section class="day"><div class="day-head"><h2>${esc(longDate(day.date))}${day.label ? ` · ${esc(day.label)}` : ''}</h2><span class="count">${esc(headcountText(day.headcount))}</span></div>${day.notes ? `<p class="note">${esc(day.notes)}</p>` : ''}${mealsTable(day)}</section>`).join('');
  const recap = model.days.map(day => `<section class="day"><div class="day-head"><h2>${esc(longDate(day.date))}</h2><span class="count">${day.headcount.total} pers.</span></div>${summaryBlocks(day.summary)}</section>`).join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(plan.title)}</title><style>${printStyles}</style></head><body>
<section class="cover"><h1 class="cover-title">${esc(plan.title)}</h1><p class="sub cover-sub">${esc(staffName)}${staffName ? ' · ' : ''}du ${esc(shortDate(plan.start_date))} au ${esc(shortDate(plan.end_date))}</p>${plan.notes ? `<p>${esc(plan.notes)}</p>` : ''}${people}${stewards}${suppliers}</section>
<section class="recap"><h2>Horaire des repas</h2>${days}</section>
<section class="recap"><h1>À acheter, jour par jour</h1><p class="sub">Quantités arrondies vers le haut.</p>${recap}</section>
<section class="recap"><h1>Par catégorie, jour par jour</h1><p class="sub">Une catégorie par fournisseur.</p>${model.byCategory.map(g => `<section class="cat day"><h2>${esc(g.category.label)}</h2>${supplierText(g.supplier) ? `<p class="note">${esc(supplierText(g.supplier))}</p>` : ''}${g.days.map(d => `<h3>${esc(longDate(d.date))}</h3><ul>${d.items.map(i => `<li>${esc(i.name)} : <strong>${esc(i.text)}</strong></li>`).join('')}</ul>`).join('')}<h3>Total</h3><ul>${g.total.map(i => `<li>${esc(i.name)} : <strong>${esc(i.text)}</strong></li>`).join('')}</ul></section>`).join('')}</section>
<section class="recap"><h1>Total du camp</h1>${summaryBlocks(model.totals)}</section>
</body></html>`;
}

// Ouvre la boîte d'impression (le navigateur propose « Enregistrer au format PDF »).
export function printCamp(html) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.append(frame);
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 60000);
  };
}

export function latexEscape(value) {
  return String(value ?? '').replace(/[\\{}$&#_%~^]/g, ch => ({ '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '$': '\\$', '&': '\\&', '#': '\\#', '_': '\\_', '%': '\\%', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' }[ch])).replace(/\r?\n/g, ' ');
}

// Source LaTeX complète (compilable avec pdflatex).
export function campLatex(model, { includePhones = false, staffName = '', categories = [] } = {}) {
  const t = latexEscape;
  const { plan } = model;
  const out = [
    '\\documentclass[a4paper,10pt]{article}',
    '\\usepackage[utf8]{inputenc}', '\\usepackage[T1]{fontenc}', '\\usepackage[french]{babel}',
    '\\usepackage[margin=1.6cm]{geometry}', '\\usepackage{longtable,booktabs,array,multicol,enumitem}',
    '\\setlength{\\parindent}{0pt}', '\\setlist{nosep,leftmargin=1.2em}',
    `\\title{${t(plan.title)}}`, `\\date{${t(`du ${shortDate(plan.start_date)} au ${shortDate(plan.end_date)}`)}}`,
    `\\author{${t(staffName)}}`, '\\begin{document}', '\\maketitle'
  ];
  if (plan.notes) out.push(`${t(plan.notes)}\\par\\medskip`);
  if (model.responsibles?.length) out.push('\\section*{Chefs responsables de l’intendance}', '\\begin{itemize}', ...model.responsibles.map(r => `\\item ${t(r.name)}${r.totem ? ` (${t(r.totem)})` : ''}${includePhones && r.contact ? ` : ${t(r.contact)}` : ''}`), '\\end{itemize}');
  const supplierCats = categories.filter(c => plan.suppliers?.[c.id] && (plan.suppliers[c.id].name || plan.suppliers[c.id].contact));
  if (supplierCats.length) out.push('\\section*{Fournisseurs}', '\\begin{itemize}', ...supplierCats.map(c => `\\item ${t(c.label)} : ${t(plan.suppliers[c.id].name || '')}${plan.suppliers[c.id].contact ? ` -- contact : ${t(plan.suppliers[c.id].contact)}` : ''}`), '\\end{itemize}');
  if (model.stewards.length) {
    out.push('\\section*{Intendants}', `\\begin{longtable}{p{6cm}p{4cm}${includePhones ? 'p{4cm}' : ''}}`, `\\toprule Nom & Présence${includePhones ? ' & Téléphone' : ''} \\\\ \\midrule`);
    for (const s of model.stewards) {
      const presence = s.present_from || s.present_to ? `${s.present_from ? shortDate(s.present_from) : 'début'} -- ${s.present_to ? shortDate(s.present_to) : 'fin'}` : 'tout le camp';
      out.push(`${t(s.name)} & ${t(presence)}${includePhones ? ` & ${t(s.phone || '')}` : ''} \\\\`);
    }
    out.push('\\bottomrule', '\\end{longtable}');
  }
  out.push('\\clearpage', '\\section*{Horaire des repas}');
  for (const day of model.days) {
    out.push(`\\subsection*{${t(longDate(day.date))}${day.label ? ` -- ${t(day.label)}` : ''}}`, `\\textbf{${t(headcountText(day.headcount))}}\\par`);
    if (day.notes) out.push(`\\textit{${t(day.notes)}}\\par`);
    const filled = day.slots.filter(s => s.meals.length);
    if (!filled.length) { out.push('Aucun repas prévu.\\par'); continue; }
    out.push('\\begin{longtable}{p{2.6cm}p{14.4cm}}');
    for (const { slot, meals } of filled) {
      for (const meal of meals) {
        const items = meal.lines.map(l => `\\item ${t(l.name)} : \\textbf{${t(l.text)}}`).join(' ');
        out.push(`\\textbf{${t(slot.label)}} & \\textbf{${t(meal.title)}} (${meal.people} pers.)${meal.notes ? ` -- \\textit{${t(meal.notes)}}` : ''}${items ? `\\begin{itemize} ${items} \\end{itemize}` : ''} \\\\ \\midrule`);
      }
    }
    out.push('\\end{longtable}');
  }
  const groups = list => list.length ? list.map(g => `\\textbf{${t(g.category.label)}}\\begin{itemize} ${g.items.map(i => `\\item ${t(i.name)} : \\textbf{${t(i.text)}}`).join(' ')} \\end{itemize}`).join('\n') : 'Rien à acheter.\\par';
  out.push('\\clearpage', '\\section*{À acheter, jour par jour}');
  for (const day of model.days) out.push(`\\subsection*{${t(longDate(day.date))} (${day.headcount.total} pers.)}`, '\\begin{multicols}{2}', groups(day.summary), '\\end{multicols}');
  out.push('\\clearpage', '\\section*{Par catégorie, jour par jour}');
  for (const g of model.byCategory) {
    out.push(`\\subsection*{${t(g.category.label)}}`);
    if (supplierText(g.supplier)) out.push(`\\textit{${t(supplierText(g.supplier))}}\\par`);
    for (const d of g.days) out.push(`\\textbf{${t(longDate(d.date))}}\\begin{itemize} ${d.items.map(i => `\\item ${t(i.name)} : \\textbf{${t(i.text)}}`).join(' ')} \\end{itemize}`);
    out.push(`\\textbf{Total}\\begin{itemize} ${g.total.map(i => `\\item ${t(i.name)} : \\textbf{${t(i.text)}}`).join(' ')} \\end{itemize}`);
  }
  out.push('\\clearpage', '\\section*{Total du camp}', '\\begin{multicols}{2}', groups(model.totals), '\\end{multicols}', '\\end{document}');
  return out.join('\n');
}
