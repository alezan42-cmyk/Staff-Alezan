// Coffre des réseaux sociaux (rôle Communication) : liens en clair, identifiants chiffrés dans le navigateur.
// Voir src/lib/vault.js pour le chiffrement. La phrase secrète n'est jamais envoyée ni stockée.
import { esc } from '../lib/escape-html.js';
import { isHttpUrl } from '../lib/meeting-program.js';
import { createVaultKey, unlockVault, encryptJson, decryptJson, generatePassword, passphraseProblem, VAULT_MIN_PASSPHRASE } from '../lib/vault.js';

const IDLE_LOCK_MS = 5 * 60 * 1000;   // verrouillage automatique après 5 minutes sans action
const REVEAL_MS = 15 * 1000;          // un mot de passe affiché se masque seul
const CLIPBOARD_CLEAR_MS = 30 * 1000; // le presse-papiers est vidé après la copie
const NETWORKS = ['Instagram', 'Facebook', 'TikTok', 'YouTube', 'X (Twitter)', 'LinkedIn', 'WhatsApp', 'Snapchat', 'Site web', 'Boîte mail'];

export async function mountSocialVault({ root, supabase, role, userId }) {
  let meta = null, accounts = [], key = null, secrets = new Map(), idleTimer = null, notice = '', editing = null;

  async function load() {
    const [metaRes, accRes] = await Promise.all([
      supabase.from('social_vault_meta').select('*').eq('role_id', role.id).maybeSingle(),
      supabase.from('social_accounts').select('id,network,url,payload,updated_at').eq('role_id', role.id).order('network')
    ]);
    if (metaRes.error || accRes.error) { root.innerHTML = `<section class="card"><h3>Réseaux sociaux</h3><p class="subheading">Accès réservé aux responsables de ce rôle.</p><p class="notice">${esc((metaRes.error || accRes.error).message)}</p></section>`; return false; }
    meta = metaRes.data; accounts = accRes.data || []; return true;
  }

  function lock(message = '') { key = null; secrets = new Map(); editing = null; clearTimeout(idleTimer); notice = message; paint(); }
  function touch() {
    if (!key) return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => (root.isConnected ? lock('Coffre verrouillé après 5 minutes d’inactivité.') : (key = null, secrets = new Map())), IDLE_LOCK_MS);
  }

  async function decryptAll() {
    secrets = new Map();
    for (const account of accounts) {
      try { secrets.set(account.id, await decryptJson(key, account.payload)); } catch { secrets.set(account.id, null); }
    }
  }

  const link = account => account.url ? `<a href="${esc(account.url)}" target="_blank" rel="noopener noreferrer">${esc(account.url.replace(/^https?:\/\//, ''))}</a>` : '<span class="subheading">pas de lien</span>';

  function accountRow(account) {
    const secret = secrets.get(account.id);
    const credentials = !key ? '<span class="vault-locked">🔒 Verrouillé</span>'
      : secret === null ? '<span class="notice">Impossible à déchiffrer</span>'
        : `<div class="vault-cred"><span>${esc(secret.login || '—')}</span>${secret.login ? `<button class="button secondary small" data-copy-login="${esc(account.id)}">Copier l’e-mail</button>` : ''}</div><div class="vault-cred"><code data-pass="${esc(account.id)}">••••••••••••</code><button class="button secondary small" data-reveal="${esc(account.id)}">Afficher</button><button class="button secondary small" data-copy-pass="${esc(account.id)}">Copier</button></div>${secret.notes ? `<p class="subheading">${esc(secret.notes)}</p>` : ''}`;
    return `<div class="vault-row" data-account="${esc(account.id)}"><div class="vault-main"><strong>${esc(account.network)}</strong>${link(account)}</div><div class="vault-creds">${credentials}</div>${key ? `<div class="vault-actions"><button class="button secondary small" data-edit="${esc(account.id)}">Modifier</button><button class="button secondary small" data-delete="${esc(account.id)}">Supprimer</button></div>` : ''}</div>`;
  }

  function formMarkup(account) {
    const secret = account ? secrets.get(account.id) || {} : {};
    return `<form class="vault-form" data-vault-form><h4>${account ? 'Modifier le compte' : 'Ajouter un compte'}</h4><div class="form-grid"><label>Réseau<input class="field" name="network" list="vault-networks" value="${esc(account?.network || '')}" required maxlength="60"><datalist id="vault-networks">${NETWORKS.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label><label>Lien du compte<input class="field" name="url" type="url" value="${esc(account?.url || '')}" placeholder="https://…" maxlength="500"></label><label>Adresse e-mail de connexion<input class="field" name="login" type="email" autocomplete="off" value="${esc(secret.login || '')}" maxlength="200"></label><label>Mot de passe<span class="vault-passrow"><input class="field" name="password" type="text" autocomplete="off" spellcheck="false" value="${esc(secret.password || '')}" maxlength="200"><button class="button secondary small" type="button" data-generate>Générer</button></span></label><label class="wide">Notes (chiffrées aussi : double authentification, code de secours…)<textarea class="field" name="notes" rows="2" maxlength="1000">${esc(secret.notes || '')}</textarea></label></div><div class="notice" data-vault-error></div><div class="vault-form-actions"><button class="button">Enregistrer</button><button class="button secondary" type="button" data-cancel-form>Annuler</button></div></form>`;
  }

  function passphraseForm(kind) {
    const create = kind === 'create', change = kind === 'change';
    return `<form class="vault-form" data-passphrase-form="${kind}"><h4>${create ? 'Créer le coffre' : change ? 'Changer la phrase secrète' : 'Déverrouiller le coffre'}</h4>${create || change ? `<p class="setup">Cette phrase protège tous les mots de passe. Elle n’est enregistrée <strong>nulle part</strong> : si elle est perdue, les mots de passe sont perdus (aucune réinitialisation possible). Conserve-la dans un gestionnaire de mots de passe et transmets-la aux responsables suivants. ${VAULT_MIN_PASSPHRASE} caractères minimum, une phrase de plusieurs mots est idéale.</p>` : ''}<label>${change ? 'Nouvelle phrase secrète' : 'Phrase secrète'}<input class="field" type="password" name="passphrase" autocomplete="off" required></label>${create || change ? '<label>Confirme la phrase secrète<input class="field" type="password" name="confirm" autocomplete="off" required></label>' : ''}<div class="notice" data-vault-error></div><div class="vault-form-actions"><button class="button">${create ? 'Créer le coffre' : change ? 'Changer' : 'Déverrouiller'}</button>${change ? '<button class="button secondary" type="button" data-cancel-form>Annuler</button>' : ''}</div></form>`;
  }

  let showForm = null; // 'add' | 'change' | null

  function paint() {
    const head = `<div class="list-head"><div><h3>Réseaux sociaux</h3><p class="subheading">Liens des comptes, e-mails et mots de passe. Les identifiants sont chiffrés dans ton navigateur : seule la phrase secrète du coffre permet de les lire.</p></div>${key ? '<div class="page-actions"><button class="button secondary small" data-change-passphrase>Changer la phrase secrète</button><button class="button secondary small" data-lock>Verrouiller</button></div>' : ''}</div>`;
    let body;
    if (!meta) body = passphraseForm('create');
    else {
      const list = accounts.length ? accounts.map(accountRow).join('') : '<p class="empty">Aucun compte enregistré.</p>';
      body = `${key ? '' : passphraseForm('unlock')}${list}${key ? (editing || showForm === 'add' ? formMarkup(editing) : showForm === 'change' ? passphraseForm('change') : '<button class="button" data-add-account>+ Ajouter un compte</button>') : ''}`;
    }
    root.innerHTML = `<section class="card social-vault">${head}${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ''}${body}</section>`;
  }

  const fail = (form, message) => { form.querySelector('[data-vault-error]').textContent = message; };

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); setTimeout(() => navigator.clipboard.writeText('').catch(() => {}), CLIPBOARD_CLEAR_MS); notice = 'Copié (le presse-papiers sera vidé dans 30 secondes).'; }
    catch { notice = 'Copie impossible : affiche le mot de passe et copie-le à la main.'; }
    const el = root.querySelector('.social-vault > .notice'); if (el) el.textContent = notice; else paint();
  }

  root.addEventListener('click', event => { touch(); const button = event.target.closest('button'); if (!button) return; handleClick(button); });
  root.addEventListener('input', touch);

  async function handleClick(button) {
    if (button.matches('[data-lock]')) return lock();
    if (button.matches('[data-add-account]')) { showForm = 'add'; editing = null; notice = ''; return paint(); }
    if (button.matches('[data-change-passphrase]')) { showForm = 'change'; editing = null; notice = ''; return paint(); }
    if (button.matches('[data-cancel-form]')) { showForm = null; editing = null; return paint(); }
    if (button.matches('[data-generate]')) { button.closest('label').querySelector('input').value = generatePassword(); return; }
    const id = button.closest('[data-account]')?.dataset.account;
    if (button.matches('[data-edit]')) { editing = accounts.find(a => a.id === id); showForm = null; return paint(); }
    if (button.matches('[data-reveal]')) {
      const code = root.querySelector(`[data-pass="${CSS.escape(id)}"]`), secret = secrets.get(id); if (!code || !secret) return;
      if (button.textContent === 'Masquer') { code.textContent = '••••••••••••'; button.textContent = 'Afficher'; return; }
      code.textContent = secret.password || '(vide)'; button.textContent = 'Masquer';
      setTimeout(() => { if (code.isConnected) { code.textContent = '••••••••••••'; button.textContent = 'Afficher'; } }, REVEAL_MS); return;
    }
    if (button.matches('[data-copy-pass]')) return copy(secrets.get(id)?.password || '');
    if (button.matches('[data-copy-login]')) return copy(secrets.get(id)?.login || '');
    if (button.matches('[data-delete]')) {
      const account = accounts.find(a => a.id === id); if (!account || !confirm(`Supprimer le compte « ${account.network} » du coffre ?`)) return;
      const { error } = await supabase.from('social_accounts').delete().eq('id', id);
      if (error) { notice = error.message; return paint(); }
      accounts = accounts.filter(a => a.id !== id); secrets.delete(id); notice = 'Compte supprimé.'; return paint();
    }
  }

  root.addEventListener('submit', async event => {
    event.preventDefault(); touch();
    const form = event.target, data = Object.fromEntries(new FormData(form));
    const submit = form.querySelector('button:not([type=button])'); submit.disabled = true;
    try {
      if (form.matches('[data-passphrase-form="create"]')) {
        const problem = passphraseProblem(data.passphrase); if (problem) return fail(form, problem);
        if (data.passphrase !== data.confirm) return fail(form, 'Les deux phrases ne sont pas identiques.');
        const created = await createVaultKey(data.passphrase);
        const { error } = await supabase.from('social_vault_meta').insert({ role_id: role.id, ...created.meta });
        if (error) return fail(form, error.message);
        meta = created.meta; key = created.key; notice = 'Coffre créé. Note ta phrase secrète en lieu sûr : elle ne peut pas être retrouvée.'; touch(); return paint();
      }
      if (form.matches('[data-passphrase-form="unlock"]')) {
        const unlocked = await unlockVault(data.passphrase, meta); if (!unlocked) return fail(form, 'Phrase secrète incorrecte.');
        key = unlocked; await decryptAll(); notice = ''; touch(); return paint();
      }
      if (form.matches('[data-passphrase-form="change"]')) {
        const problem = passphraseProblem(data.passphrase); if (problem) return fail(form, problem);
        if (data.passphrase !== data.confirm) return fail(form, 'Les deux phrases ne sont pas identiques.');
        const created = await createVaultKey(data.passphrase);
        const rows = [];
        for (const account of accounts) { const secret = secrets.get(account.id); if (secret === null || secret === undefined) return fail(form, 'Un compte n’a pas pu être déchiffré : changement annulé.'); rows.push({ id: account.id, payload: await encryptJson(created.key, secret) }); }
        const { error } = await supabase.rpc('rotate_social_vault', { p_role: role.id, p_salt: created.meta.salt, p_verifier: created.meta.verifier, p_iterations: created.meta.iterations, p_accounts: rows });
        if (error) return fail(form, error.message);
        key = created.key; meta = created.meta; accounts = accounts.map(a => ({ ...a, payload: rows.find(r => r.id === a.id).payload })); showForm = null; notice = 'Phrase secrète changée. Communique la nouvelle phrase aux autres responsables.'; touch(); return paint();
      }
      if (form.matches('[data-vault-form]')) {
        const network = String(data.network || '').trim(), url = String(data.url || '').trim();
        if (!network) return fail(form, 'Indique le réseau.');
        if (url && !isHttpUrl(url)) return fail(form, 'Le lien doit commencer par https://');
        const secret = { login: String(data.login || '').trim(), password: String(data.password || ''), notes: String(data.notes || '').trim() };
        const payload = await encryptJson(key, secret);
        const row = { role_id: role.id, network, url: url || null, payload, updated_at: new Date().toISOString() };
        const result = editing
          ? await supabase.from('social_accounts').update(row).eq('id', editing.id).select('id,network,url,payload,updated_at').single()
          : await supabase.from('social_accounts').insert({ ...row, created_by: userId }).select('id,network,url,payload,updated_at').single();
        if (result.error) return fail(form, result.error.message);
        accounts = editing ? accounts.map(a => (a.id === editing.id ? result.data : a)) : [...accounts, result.data].sort((a, b) => a.network.localeCompare(b.network, 'fr'));
        secrets.set(result.data.id, secret); editing = null; showForm = null; notice = 'Enregistré.'; return paint();
      }
    } finally { submit.disabled = false; }
  });

  if (await load()) paint();
}
