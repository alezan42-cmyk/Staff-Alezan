const normalizeHeader = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, '_');

export function parseCsvMatrix(text) {
  const source = String(text || '').replace(/^\uFEFF/, '');
  const firstLine = source.split(/\r?\n/, 1)[0] || '';
  const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"' && quoted && source[i + 1] === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) { row.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && source[i + 1] === '\n') i++;
      row.push(cell); if (row.some(value => value.trim())) rows.push(row); row = []; cell = '';
    } else cell += char;
  }
  row.push(cell); if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

export function parseCsv(text) {
  const rows = parseCsvMatrix(text);
  if (rows.length < 2) throw new Error('Le CSV doit contenir une ligne d’en-têtes et au moins un scout.');
  const headers = rows.shift().map(normalizeHeader);
  const aliases = { nom: 'name', 'nom_du_scout': 'name', scout: 'name', scout_name: 'name', name: 'name', totem: 'totem', scout_id: 'scout_id', parent_email_1: 'parent_email_1', parent_email_2: 'parent_email_2', email_parent_1: 'parent_email_1', email_parent_2: 'parent_email_2', 'e_mail_parent_1': 'parent_email_1', 'e_mail_parent_2': 'parent_email_2', 'mail_parent_1': 'parent_email_1', 'mail_parent_2': 'parent_email_2', parent: 'parent_name', guardian: 'parent_name', guardian_name: 'parent_name', responsable: 'parent_name', nom_du_parent: 'parent_name', parent_name: 'parent_name', email: 'email', e_mail: 'email', 'e-mail': 'email', courriel: 'email', telephone: 'phone', téléphone: 'phone', phone: 'phone', gsm: 'phone', relation: 'relationship', lien: 'relationship', relationship: 'relationship', saison: 'season', season: 'season', patrouille: 'patrol', patrol: 'patrol', source: 'source', origine: 'source', statut: 'status', status: 'status', notes: 'notes', note: 'notes', id: 'id' };
  const columns = headers.map(header => aliases[header]);
  if (!columns.includes('name')) throw new Error('Colonne « Nom » manquante. Colonnes acceptées : Nom, Patrouille, Source, Statut, Notes.');
  return rows.map(values => Object.fromEntries(columns.map((key, index) => [key, String(values[index] || '').trim()]).filter(([key]) => key))).filter(item => item.name);
}

const csvCell = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
export function serializeScoutsCsv(scouts) {
  const fields = ['id', 'name', 'patrol', 'source', 'status', 'notes'];
  const header = ['id', 'Nom', 'Patrouille', 'Source', 'Statut', 'Notes'];
  return `\uFEFF${header.map(csvCell).join(';')}\r\n${scouts.map(scout => fields.map(field => csvCell(scout[field])).join(';')).join('\r\n')}`;
}
