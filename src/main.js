import { createClient } from '@supabase/supabase-js';
import { esc } from './lib/escape-html.js';
import { parseCsv, serializeScoutsCsv } from './lib/csv.js';
import { profileChipMarkup } from './components/profile-chip.js';
import { authPage } from './pages/auth-page.js';
import { todoPage, recurrencesPage } from './pages/task-pages.js';
import { roleWorkspacePage } from './pages/role-workspace-page.js';
import { membershipApprovalsPage } from './pages/team-page.js';
import { documentsPage, scoutRegisterPage } from './pages/documents-page.js';
import { homePage } from './pages/home-page.js';
import { profilePage } from './pages/profile-page.js';
import { calendarPage } from './pages/calendar-page.js';
import { teamRosterPage } from './pages/team-roster-page.js';

const config = {
  url: import.meta.env.VITE_SUPABASE_URL || '',
  key: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  staffName: import.meta.env.VITE_STAFF_NAME || 'Mon staff',
  season: import.meta.env.VITE_SEASON || '',
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  googleApiKey: import.meta.env.VITE_GOOGLE_API_KEY || '',
  googleAppId: import.meta.env.VITE_GOOGLE_APP_ID || '',
  googleDriveFolderId: import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID || ''
};
const main = document.querySelector('#main');
const userArea = document.querySelector('#user-area');
const logoutArea = document.querySelector('#logout-area');
const brandName = document.querySelector('#brand-name');
let supabase, session, profile, activeView = 'Accueil', tasks = [], events = [], scouts = [], members = [], roles = [], assignments = [], staffSeasons = [], roleDocuments = [], documents = [], taskTemplates = [], pendingProfiles = [], pendingProfilesError = '', month = new Date(), driveToken = '', driveTokenExpiresAt = 0, drivePickerPromise;
const seasonNow = new Date().getMonth() >= 7 ? new Date().getFullYear() : new Date().getFullYear()-1;
const currentSeason = config.season || `${seasonNow}-${seasonNow+1}`;
const seasonStart = Number(currentSeason.split('-')[0]) || seasonNow;
const nextSeason = `${seasonStart+1}-${seasonStart+2}`;
const views = ['Accueil', 'Équipe', 'TODO', 'Calendrier', 'Documents'];
document.title = `${config.staffName} · Staff`;
if(brandName)brandName.textContent=config.staffName;
const dateLabel = value => new Intl.DateTimeFormat('fr-BE',{day:'numeric',month:'short'}).format(new Date(`${value}T12:00:00`));
const todayISO = () => new Date().toISOString().slice(0,10);
const activeMembers = () => members.filter(m => staffSeasons.some(x => x.staff_member_id===m.id && x.season===currentSeason));
const activeAssignments = () => assignments.filter(a => a.season===currentSeason && staffSeasons.some(x => x.staff_member_id===a.staff_member_id && x.season===currentSeason));
const myActiveAssignments = () => activeAssignments().filter(a => a.staff_member_id === profile?.staff_member_id);
const myRoles = () => roles.filter(r => r.name!=='Staff' && myActiveAssignments().some(a => a.role_id === r.id));
const assignableRoles = () => roles.filter(r => r.name!=='Staff');

function renderLogin(message='') {
  userArea.innerHTML = '';
  logoutArea.innerHTML = '';
  main.innerHTML = authPage({staffName:config.staffName,season:config.season,message,configured:Boolean(config.url&&config.key)});
  document.querySelectorAll('[data-oauth-provider]').forEach(button=>button.onclick=()=>socialLogin(button.dataset.oauthProvider));
  let mode='login';
  document.querySelectorAll('[data-auth-mode]').forEach(button=>button.onclick=()=>{mode=button.dataset.authMode;const signup=mode==='signup';document.querySelector('#display-name').hidden=!signup;document.querySelector('#display-name-label').hidden=!signup;document.querySelector('#display-name').required=signup;document.querySelector('#password').autocomplete=signup?'new-password':'current-password';document.querySelector('#auth-submit').textContent=signup?'Créer mon compte':'Se connecter';document.querySelector('#login-notice').textContent='';});
  document.querySelector('#login-form').addEventListener('submit',e=>mode==='signup'?signup(e):login(e));
}
async function socialLogin(provider) {
  if(!supabase){renderLogin('Configure Supabase avant de te connecter.');return;}
  const notice=document.querySelector('#login-notice');
  document.querySelectorAll('[data-oauth-provider]').forEach(item=>item.disabled=true);
  try{
    const {error}=await supabase.auth.signInWithOAuth({provider,options:{redirectTo:window.location.origin}});
    if(error){notice.textContent=error.message;document.querySelectorAll('[data-oauth-provider]').forEach(item=>item.disabled=false);}
  }catch(error){notice.textContent=error.message||'La connexion OAuth a échoué.';document.querySelectorAll('[data-oauth-provider]').forEach(item=>item.disabled=false);}
}
async function login(e) {
  e.preventDefault();
  if (!supabase) { renderLogin('Le projet Supabase doit être configuré avant la première connexion.'); return; }
  const notice = document.querySelector('#login-notice');
  const {error} = await supabase.auth.signInWithPassword({email:document.querySelector('#email').value,password:document.querySelector('#password').value});
  if (error) notice.textContent = error.message;
}
async function signup(e) {
  e.preventDefault();
  if (!supabase) { renderLogin('Le projet Supabase doit être configuré avant la création du compte.'); return; }
  const notice=document.querySelector('#login-notice'),button=document.querySelector('#auth-submit');button.disabled=true;
  const {data,error}=await supabase.auth.signUp({email:document.querySelector('#email').value.trim(),password:document.querySelector('#password').value,options:{data:{display_name:document.querySelector('#display-name').value.trim()},emailRedirectTo:window.location.origin}});
  button.disabled=false;
  if(error){notice.textContent=error.message;return;}
  if(data.session){notice.textContent='Compte créé. Le profil de base est créé automatiquement; un chef doit autoriser ton accès avant l’ouverture du staff.';return;}
  notice.textContent='Compte créé. Consulte ta boîte mail pour confirmer l’adresse, puis connecte-toi. Un chef devra ensuite autoriser ton accès au staff.';
}
async function start() {
  if (!config.url || !config.key) return renderLogin();
  supabase = createClient(config.url, config.key);
  const {data:{session:current}} = await supabase.auth.getSession();
  session = current;
  supabase.auth.onAuthStateChange((_event,next) => { session=next; setTimeout(bootstrap,0); });
  await bootstrap();
}
async function bootstrap() {
  if (!session) return renderLogin();
  const {data:who,error:profileError} = await supabase.from('profiles').select('display_name,email,role,staff_member_id,created_at').eq('id',session.user.id).single();
  if (profileError) { main.innerHTML=`<div class="login-wrap"><div class="login-card"><h1>Profil indisponible</h1><p>Le compte est connecté, mais son profil n’a pas pu être lu.</p><div class="setup">${esc(profileError.message)}</div><button class="button" id="signout">Se déconnecter</button></div></div>`;document.querySelector('#signout').onclick=()=>supabase.auth.signOut();return; }
  profile=who;
  if (who?.role !== 'chef') { userArea.innerHTML='';logoutArea.innerHTML=`<button class="logout" id="logout">Déconnexion</button>`;main.innerHTML=`<section class="login-wrap"><div class="login-card"><span class="eyebrow">${esc(config.staffName)}</span><h1>Inscription en attente</h1><p>Un membre du staff déjà autorisé doit valider ton inscription. Tu pourras ensuite compléter ton profil et choisir tes rôles.</p><p class="subheading">Adresse : ${esc(session.user.email||'')}</p><button class="button secondary" id="refresh-approval">Vérifier mon accès</button><button class="button" id="signout">Se déconnecter</button></div></section>`;document.querySelector('#logout').onclick=()=>supabase.auth.signOut();document.querySelector('#signout').onclick=()=>supabase.auth.signOut();document.querySelector('#refresh-approval').onclick=()=>bootstrap();return; }
  profile.display_name=profile.display_name||session.user.user_metadata?.full_name||session.user.user_metadata?.name||session.user.email?.split('@')[0]||'Chef';
  const {data:pending,error:pendingError}=await supabase.from('profiles').select('id,display_name,email,created_at').eq('role','member').order('created_at',{ascending:true});
  pendingProfiles=pending||[];pendingProfilesError=pendingError?.message||'';
  const [taskRes,eventRes,scoutRes,memberRes,settingsRes,roleRes,assignmentRes,templateRes,seasonRes,documentRes] = await Promise.all([
    supabase.from('tasks').select('*, staff_roles(name,description)').or(`season.eq.${currentSeason},season.is.null`).order('created_at',{ascending:false}),
    supabase.from('calendar_events').select('*').order('starts_at'),
    supabase.from('scout_lists').select('*').order('created_at',{ascending:false}),
    supabase.from('staff_members').select('*').order('name'),
    supabase.from('app_settings').select('value').eq('key','google_drive_folder_id').maybeSingle(),
    supabase.from('staff_roles').select('*').order('name'),
    supabase.from('role_assignments').select('*, staff_roles(name), staff_members(name,totem)').in('season',[currentSeason,nextSeason]),
    supabase.from('task_templates').select('*, staff_roles(name)').order('title'),
    supabase.from('staff_seasons').select('*'),
    supabase.from('staff_documents').select('*, staff_roles(name)').order('updated_at',{ascending:false})
  ]);
  const error=[taskRes,eventRes,scoutRes,memberRes,settingsRes,roleRes,assignmentRes,templateRes,seasonRes,documentRes].find(x=>x.error);
  if (error) { main.innerHTML=`<div class="login-wrap"><div class="login-card"><h1>Connexion réussie</h1><p>La base n’est pas encore initialisée. Exécute <b>supabase/schema.sql</b> dans ton projet Supabase.</p><div class="setup">${esc(error.error.message)}</div><button class="button" id="signout">Se déconnecter</button></div></div>`; document.querySelector('#signout').onclick=()=>supabase.auth.signOut();return; }
  tasks=taskRes.data;events=eventRes.data;scouts=scoutRes.data;members=memberRes.data;roles=roleRes.data;assignments=assignmentRes.data;taskTemplates=templateRes.data;staffSeasons=seasonRes.data;documents=documentRes.data;config.googleDriveFolderId=settingsRes.data?.value||config.googleDriveFolderId; render();
}
function shell(content) {
  const member=members.find(m=>m.id===profile.staff_member_id);
  userArea.innerHTML=profileChipMarkup(profile,member);
  logoutArea.innerHTML=`<button class="logout" id="logout">Déconnexion</button>`;
  const navButtons=list=>list.map(v=>`<button data-view="${v}" class="${activeView===v||v==='TODO'&&activeView==='Récurrences'?'active':''}">${v}</button>`).join('');
  const roleMenu=myRoles().map(r=>`<button data-role-view="${r.id}" class="${activeView===`role:${r.id}`?'active':''}">${esc(r.name)}</button>`).join('')||'<span class="nav-empty">Inscris-toi à un rôle dans ton profil pour le voir ici.</span>';
  main.innerHTML=`<div class="main-shell"><div class="topline"><div><div class="eyebrow">${esc(config.staffName)}${config.season?` · Saison ${esc(config.season)}`:''}</div><h1 class="heading">Le staff, au même endroit.</h1><p class="subheading">Les tâches, les scouts, les fichiers et les rendez-vous de l’équipe.</p></div></div><nav class="nav">${navButtons(views.slice(0,3))}<details class="nav-dropdown ${activeView.startsWith('role:')?'is-active':''}"><summary>Mes rôles</summary><div class="nav-menu">${roleMenu}</div></details>${navButtons(views.slice(3))}</nav>${!profile.staff_member_id?`<div class="profile-reminder">Relie ton compte à une fiche staff et indique tes saisons pour apparaître dans les rôles. <button class="button secondary small" data-view="Mon profil">Compléter mon profil</button></div>`:''}${content}</div>`;
  document.querySelector('#logout').onclick=()=>supabase.auth.signOut();
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{activeView=b.dataset.view;render()});
  document.querySelectorAll('[data-task-section]').forEach(b=>b.onclick=()=>{activeView=b.dataset.taskSection;render()});
  document.querySelectorAll('[data-role-view]').forEach(b=>b.onclick=()=>{activeView=`role:${b.dataset.roleView}`;render()});
}
function render() { if(activeView.startsWith('role:'))return roleView(activeView.slice(5));if(activeView==='Mon profil')return profileView();if(activeView==='Accueil')return dashboard();if(activeView==='Équipe')return teamView();if(activeView==='TODO')return todoView();if(activeView==='Récurrences')return recurringView();if(activeView==='Documents')return documentsView();if(activeView==='Calendrier')return calendarView();calendarView(); }
function dashboard() {
  const done=tasks.filter(t=>t.status==='done').length, progress=staffProgress();
  const upcomingEvents=events.filter(e=>e.starts_at>=todayISO()).slice(0,4);
  const urgent=tasks.filter(t=>t.priority==='urgent'&&t.status!=='done').length;
  const stats=`<article class="card"><div class="stat-label">Tâches à suivre</div><div class="stat-value">${tasks.filter(t=>t.status!=='done').length}</div><div class="stat-note">${urgent} urgente${urgent===1?'':'s'}</div></article><article class="card"><div class="stat-label">Avancement</div><div class="stat-value">${progress}%</div><div class="stat-note">Moyenne des avancées individuelles</div></article><article class="card"><div class="stat-label">Liste scout</div><div class="stat-value">${scouts.length}</div><div class="stat-note">Pistes à prendre en charge</div></article><article class="card"><div class="stat-label">Prochains rendez-vous</div><div class="stat-value">${upcomingEvents.length}</div><div class="stat-note">Dans le calendrier du staff</div></article>`;
  const upcoming=upcomingEvents.length?upcomingEvents.map(eventRow).join(''):'<div class="empty">Aucun rendez-vous prévu pour le moment.</div>';
  const memberCards=activeMembers().slice(0,8).map(m=>`<div class="member-row"><div class="avatar">${esc((m.name||'?').slice(0,1))}</div><div class="row-main"><strong>${esc(m.name)}</strong><span>${esc(activeAssignments().filter(a=>a.staff_member_id===m.id).map(a=>a.staff_roles?.name).filter(Boolean).join(', ')||'Aucun rôle attribué')}</span></div><span class="count">${memberTaskMetrics([m.name,m.totem]).done}/${memberTaskMetrics([m.name,m.totem]).total}</span></div>`).join('');
  shell(homePage({stats,progress:{done,total:tasks.length,percent:progress},taskPreview:taskRows(tasks.slice(0,4),false),upcoming,members:memberCards}));
  bindTaskPanels();
}
function memberTaskMetrics(target){const targets=Array.isArray(target)?target:[target],assigned=tasks.filter(t=>taskOwners(t).some(x=>targets.some(y=>String(y||'').toLowerCase()===String(x||'').toLowerCase()))),done=assigned.filter(t=>t.status==='done').length;return {urgent:assigned.filter(t=>t.priority==='urgent'&&t.status!=='done').length,todo:assigned.filter(t=>t.status==='todo').length,doing:assigned.filter(t=>t.status==='doing').length,done,total:assigned.length,pct:assigned.length?Math.round(done/assigned.length*100):0};}
function staffProgress(){const rates=[...activeMembers().map(m=>memberTaskMetrics([m.name,m.totem]).pct),memberTaskMetrics('Staff').pct];return rates.length?Math.round(rates.reduce((a,b)=>a+b,0)/rates.length):0;}
function teamView(){
  const row=(label,m,values={},roleText='')=>`<tr><td>${esc(label)}</td><td>${esc(m?.totem||'')}</td><td>${m?.contact?`<a href="tel:${esc(m.contact)}">${esc(m.contact)}</a>`:'—'}</td><td>${esc((m?.patrols||[]).join(', ')||'—')}</td><td>${esc(roleText||'—')}</td><td>${values.urgent}</td><td>${values.todo}</td><td>${values.doing}</td><td>${values.done}</td><td>${values.total}</td><td>${values.pct}%</td></tr>`;
  const rows=activeMembers().map(m=>row(m.name,m,memberTaskMetrics([m.name,m.totem]),activeAssignments().filter(a=>a.staff_member_id===m.id).map(a=>a.staff_roles?.name).filter(Boolean).join(', '))).join('')+row('TOUT le monde',null,memberTaskMetrics('Staff'));
  shell(`${membershipApprovalsPage({requests:pendingProfiles,error:pendingProfilesError,esc})}${teamRosterPage({count:activeMembers().length,rows,esc})}`);
  document.querySelectorAll('[data-approve-profile]').forEach(button=>button.onclick=()=>approveProfile(button.dataset.approveProfile,button));
}
async function approveProfile(profileId,button){button.disabled=true;button.textContent='Validation…';const {error}=await supabase.from('profiles').update({role:'chef'}).eq('id',profileId).eq('role','member');if(error){button.disabled=false;button.textContent='Valider l’inscription';alert(error.message);return;}await bootstrap();activeView='Équipe';render();}
function taskOwners(t){if(t.assignee){const names=t.assignee.split(',').map(x=>x.trim()).filter(Boolean);return names.filter(name=>{const roster=members.find(m=>[m.name,m.totem].some(x=>String(x||'').toLowerCase()===name.toLowerCase()));return !roster||activeMembers().some(m=>m.id===roster.id);});}if(!t.role_id)return [];return activeAssignments().filter(a=>a.role_id===t.role_id).map(a=>a.staff_members?.totem||a.staff_members?.name).filter(Boolean)}
function taskResponsibility(t){const owners=taskOwners(t);if(owners.length)return owners.join(', ');const role=roles.find(r=>r.id===t.role_id);return role?`Rôle : ${role.name}`:'À attribuer'}
function taskRows(list,check=true){return list.length?list.map(t=>`<div class="task-row">${check?`<input class="task-check" type="checkbox" data-done="${t.id}" ${t.status==='done'?'checked':''} aria-label="Terminer ${esc(t.title)}">`:''}<div class="row-main"><strong>${esc(t.title)}</strong><span>${esc(t.team||'Équipe à préciser')} · ${esc(taskResponsibility(t))}${t.due_date?` · échéance ${dateLabel(t.due_date)}`:''}${t.work_location?` · ${esc(t.work_location)}`:''}${t.progress_note?` · ${esc(t.progress_note)}`:''}${t.source_link?` · ${/^https?:\/\//i.test(t.source_link)?`<a href="${esc(t.source_link)}" target="_blank" rel="noopener">Lien</a>`:esc(t.source_link)}`:''}</span></div><span class="badge ${t.status==='done'?'done':t.status==='doing'?'doing':t.priority==='urgent'?'urgent':''}">${t.status==='done'?'Terminée':t.status==='doing'?'En cours':t.priority==='urgent'?'Urgente':'À faire'}</span><button class="button secondary small" data-open-task="${t.id}">Panneau</button>${check?`<button class="button secondary small" data-edit-task="${t.id}">Modifier</button>`:''}</div>`).join(''):'<div class="empty">Aucune tâche ici pour le moment.</div>'}
function bindTaskPanels(){document.querySelectorAll('[data-open-task]').forEach(b=>b.onclick=()=>openTaskPanel(b.dataset.openTask));}
function todoView(){shell(todoPage({members:activeMembers(),taskRows:''}));const fill=()=>{const status=document.querySelector('#task-filter').value,person=document.querySelector('#person-filter').value;document.querySelector('#task-list').innerHTML=taskRows(tasks.filter(t=>(status==='all'||t.status===status)&&(person==='all'||taskOwners(t).some(x=>x===person||activeMembers().find(m=>m.name===person)?.totem===x))),true);bindTaskPanels();document.querySelectorAll('[data-done]').forEach(c=>c.onchange=()=>setTaskDone(c.dataset.done,c.checked));document.querySelectorAll('[data-edit-task]').forEach(b=>b.onclick=()=>taskModal(tasks.find(t=>t.id===b.dataset.editTask)));};fill();document.querySelectorAll('#task-filter,#person-filter').forEach(s=>s.onchange=fill);document.querySelector('#add-task').onclick=()=>taskModal();}
const monthNames=['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
async function openTaskPanel(taskId){const task=tasks.find(t=>t.id===taskId);if(!task)return;const backdrop=document.createElement('div');backdrop.className='modal-backdrop';backdrop.innerHTML='<section class="task-panel"><div class="empty">Chargement du panneau…</div></section>';document.body.append(backdrop);backdrop.onclick=e=>{if(e.target===backdrop)backdrop.remove()};try{await renderTaskPanel(task,backdrop);}catch(error){backdrop.querySelector('.task-panel').innerHTML=`<div class="list-head"><h2>Impossible d’ouvrir la tâche</h2><button class="button secondary" data-close-task>Fermer</button></div><p class="notice">${esc(error.message||String(error))}</p>`;backdrop.querySelector('[data-close-task]').onclick=()=>backdrop.remove();}}
async function renderTaskPanel(task,backdrop){const [todoRes,noteRes]=await Promise.all([supabase.from('task_monthly_todos').select('*').eq('task_id',task.id).order('month').order('position'),supabase.from('task_notes').select('*, profiles(display_name)').eq('task_id',task.id).order('created_at',{ascending:false})]);if(todoRes.error)throw new Error(todoRes.error.message);if(noteRes.error)throw new Error(noteRes.error.message);const monthlyTodos=todoRes.data||[],notes=noteRes.data||[],linkedFileUrl=task.drive_file_url||(/drive.google.com/i.test(task.source_link||'')?task.source_link:''),roleGuide=task.staff_roles?.description?`<aside class="notice role-guidance"><strong>Repères du rôle · ${esc(task.staff_roles.name)}</strong><p>${esc(task.staff_roles.description)}</p></aside>`:'';backdrop.querySelector('.task-panel').innerHTML=`<header class="task-panel-head"><div><div class="eyebrow">Panneau de tâche · ${esc(task.team||'Staff')}</div><h2>${esc(task.title)}</h2><p class="subheading">${esc(taskResponsibility(task))}${task.due_date?` · Échéance ${dateLabel(task.due_date)}`:''}</p></div><button class="button secondary" data-close-task aria-label="Fermer">Fermer</button></header><div class="task-panel-grid"><section class="card task-panel-section"><h3>Description de l’activité</h3><p class="task-description">${esc(task.description||'Aucune description spécifique pour le moment.')}</p>${roleGuide}${linkedFileUrl?`<a class="button secondary" href="${esc(linkedFileUrl)}" target="_blank" rel="noopener">Ouvrir ${esc(task.drive_file_name||'le fichier Drive lié')}</a>`:'<p class="subheading">Aucun fichier Drive lié. Ajoute son lien en modifiant la tâche.</p>'}</section><section class="card task-panel-section"><h3>TODO par mois</h3><div class="monthly-todos">${monthNames.map((name,index)=>{const items=monthlyTodos.filter(x=>x.month===index+1);return `<details ${items.length?'':'class="month-empty"'}><summary>${name}<span>${items.filter(x=>x.completed).length}/${items.length}</span></summary>${items.map(x=>`<label class="monthly-todo ${x.completed?'is-done':''}"><input type="checkbox" data-monthly-check="${x.id}" ${x.completed?'checked':''}><span><strong>${esc(x.title)}</strong>${x.description?`<small>${esc(x.description)}</small>`:''}</span></label>`).join('')||'<p class="subheading month-placeholder">Aucun TODO prévu ce mois-ci.</p>'}</details>`}).join('')}</div><form id="add-monthly-todo" class="task-inline-form"><label>Mois</label><select name="month" required>${monthNames.map((name,index)=>`<option value="${index+1}">${name}</option>`).join('')}</select><label>Nouveau TODO</label><input class="field" name="title" maxlength="180" placeholder="Ex. Envoyer les convocations" required><label>Description</label><textarea name="description" rows="2" placeholder="Détails ou résultat attendu"></textarea><button class="button">Ajouter le TODO mensuel</button></form></section><section class="card task-panel-section"><h3>Notes de la tâche</h3><form id="add-task-note" class="task-inline-form"><label>Ajouter une note</label><textarea name="body" rows="3" maxlength="5000" placeholder="Avancée, décision, point à reprendre…" required></textarea><button class="button">Ajouter la note</button></form><div class="task-notes">${notes.map(n=>`<article class="task-note"><div class="task-note-meta"><strong>${esc(n.profiles?.display_name||'Chef')}</strong><time>${new Intl.DateTimeFormat('fr-BE',{dateStyle:'medium',timeStyle:'short'}).format(new Date(n.created_at))}</time></div><p>${esc(n.body)}</p></article>`).join('')||'<p class="subheading">Pas encore de note.</p>'}</div></section></div>`;backdrop.querySelector('[data-close-task]').onclick=()=>backdrop.remove();backdrop.querySelector('#add-monthly-todo').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));const {error}=await supabase.from('task_monthly_todos').insert({task_id:task.id,month:Number(v.month),title:v.title.trim(),description:v.description.trim()||null,created_by:session.user.id});if(error){alert(error.message);return;}await renderTaskPanel(task,backdrop)};backdrop.querySelector('#add-task-note').onsubmit=async e=>{e.preventDefault();const body=new FormData(e.target).get('body').trim();const {error}=await supabase.from('task_notes').insert({task_id:task.id,author_id:session.user.id,body});if(error){alert(error.message);return;}await renderTaskPanel(task,backdrop)};backdrop.querySelectorAll('[data-monthly-check]').forEach(c=>c.onchange=async()=>{const {error}=await supabase.from('task_monthly_todos').update({completed:c.checked,completed_at:c.checked?new Date().toISOString():null}).eq('id',c.dataset.monthlyCheck);if(error){alert(error.message);return;}await renderTaskPanel(task,backdrop)});}
async function setTaskDone(id,done){const {error}=await supabase.from('tasks').update({status:done?'done':'todo',completed_at:done?new Date().toISOString():null}).eq('id',id);if(error)alert(error.message);await bootstrap();}
function calendarView(){
  const y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1),offset=(first.getDay()+6)%7,start=new Date(y,m,1-offset),days=Array.from({length:42},(_,i)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+i));
  const rawMonth=new Intl.DateTimeFormat('fr-BE',{month:'long',year:'numeric'}).format(month),monthName=rawMonth.charAt(0).toUpperCase()+rawMonth.slice(1);
  shell(calendarPage({monthName,days,monthIndex:m,year:y,events,esc,todayISO,eventRow}));
  document.querySelector('#prev').onclick=()=>{month=new Date(y,m-1,1);calendarView()};
  document.querySelector('#next').onclick=()=>{month=new Date(y,m+1,1);calendarView()};
  document.querySelector('#add-event').onclick=()=>eventModal();
}
function openModal(title,fields,onSave){const backdrop=document.createElement('div');backdrop.className='modal-backdrop';backdrop.innerHTML=`<form class="modal"><h2>${title}</h2><div class="form-grid">${fields}</div><div class="notice" data-modal-error></div><div class="modal-actions"><button type="button" class="button secondary" data-cancel>Annuler</button><button class="button">Enregistrer</button></div></form>`;document.body.append(backdrop);backdrop.querySelector('[data-cancel]').onclick=()=>backdrop.remove();backdrop.onclick=e=>{if(e.target===backdrop)backdrop.remove()};backdrop.querySelector('form').onsubmit=async e=>{e.preventDefault();const formData=new FormData(e.target),values=Object.fromEntries(formData);for(const name of new Set(formData.keys()))if(formData.getAll(name).length>1)values[name]=formData.getAll(name);try{await onSave(values);backdrop.remove();await bootstrap();}catch(error){backdrop.querySelector('[data-modal-error]').textContent=error.message||String(error)}};}
function taskModal(task=null){const value=(key,fallback='')=>esc(task?.[key]??fallback);const selected=(key,v,fallback)=>((task?.[key]||fallback)===v?'selected':'');openModal(task?'Modifier la tâche':'Nouvelle tâche',`<div class="wide"><label>Tâche</label><input class="field" name="title" value="${value('title')}" required></div><div><label>Équipe / pôle</label><input class="field" name="team" value="${value('team')}" placeholder="Ex. Intendance"></div><div><label>Rôle concerné (facultatif)</label><select name="role_id"><option value="">Aucun rôle</option>${roles.map(r=>`<option value="${r.id}" ${task?.role_id===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select></div><div><label>Responsable(s) direct(s)</label><input class="field" name="assignee" value="${value('assignee')}" list="staff-options" placeholder="Nom ou totem"><datalist id="staff-options">${activeMembers().flatMap(m=>[m.name,m.totem].filter(Boolean)).map(x=>`<option value="${esc(x)}">`).join('')}</datalist></div><div class="wide"><label>Description de la tâche</label><textarea class="field" name="description" rows="3">${value('description')}</textarea></div><div><label>Échéance</label><input class="field" type="date" name="due_date" value="${value('due_date')}"></div><div><label>Urgence</label><select name="priority"><option value="normal" ${selected('priority','normal','normal')}>Non urgente</option><option value="urgent" ${selected('priority','urgent','normal')}>Urgente</option></select></div><div><label>Progression</label><select name="status"><option value="todo" ${selected('status','todo','todo')}>À faire</option><option value="doing" ${selected('status','doing','todo')}>En cours</option><option value="done" ${selected('status','done','todo')}>Terminée</option></select></div><div><label>Où</label><input class="field" name="work_location" value="${value('work_location')}" placeholder="En ligne, local…"></div><div class="wide"><label>Avancée / notes</label><textarea name="progress_note" rows="2">${value('progress_note')}</textarea></div><div class="wide"><label>Lien vers le fichier Drive</label><input class="field" name="drive_file_url" value="${/^https?:\/\//i.test(task?.drive_file_url||'')?value('drive_file_url'):``}" type="url" placeholder="https://drive.google.com/…"></div><div><label>Nom du fichier</label><input class="field" name="drive_file_name" value="${value('drive_file_name')}" placeholder="Ordre du jour…"></div><div class="wide"><label>Autre lien (facultatif)</label><input class="field" name="source_link" value="${/^https?:\/\//i.test(task?.source_link||'')?value('source_link'):''}" type="url" placeholder="https://…"></div>`,async v=>{const payload={title:v.title,season:currentSeason,team:v.team||null,description:v.description||null,drive_file_url:v.drive_file_url||null,drive_file_name:v.drive_file_name||null,role_id:v.role_id||null,assignee:v.assignee||null,due_date:v.due_date||null,priority:v.priority,status:v.status,work_location:v.work_location||null,progress_note:v.progress_note||null,source_link:v.source_link||null,completed_at:v.status==='done'?(task?.completed_at||new Date().toISOString()):null};const query=task?supabase.from('tasks').update(payload).eq('id',task.id):supabase.from('tasks').insert({...payload,created_by:session.user.id});const {error}=await query;if(error)alert(error.message)});}
function scoutModal(s){openModal(s?'Modifier la fiche scout':'Nouvelle fiche scout',`<div class="wide"><label>Nom du scout</label><input class="field" name="name" value="${esc(s?.name||'')}" required></div><div><label>Patrouille</label><input class="field" name="patrol" value="${esc(s?.patrol||'')}"></div><div><label>Source</label><input class="field" name="source" value="${esc(s?.source||'')}"></div><div><label>Statut</label><select name="status">${['À contacter','Contacté','À relancer','Inscrit'].map(x=>`<option ${s?.status===x?'selected':''}>${x}</option>`).join('')}</select></div><div class="wide"><label>Notes</label><textarea name="notes" rows="3">${esc(s?.notes||'')}</textarea></div>`,async v=>{const query=s?supabase.from('scout_lists').update(v).eq('id',s.id):supabase.from('scout_lists').insert({...v,created_by:session.user.id});const {error}=await query;if(error)throw new Error(error.message)});}
function eventModal(){openModal('Ajouter une réunion ou un événement',`<div class="wide"><label>Nom</label><input class="field" name="title" required></div><div><label>Date</label><input class="field" name="starts_at" type="date" required value="${todayISO()}"></div><div><label>Heure de début</label><input class="field" name="starts_time" type="time"></div><div><label>Heure de fin</label><input class="field" name="ends_time" type="time"></div><div><label>Lieu</label><input class="field" name="location" placeholder="Adresse ou lien de visioconférence"></div><div class="wide"><label>Chefs responsables (séparés par des virgules)</label><input class="field" name="responsible_names" list="chief-options" placeholder="Ex. Aquila, Asio"><datalist id="chief-options">${activeMembers().map(m=>`<option value="${esc(m.totem||m.name)}">`).join('')}</datalist></div><div class="wide"><label>Fichier ou document de réunion (lien Drive)</label><input class="field" name="file_url" type="url" placeholder="https://drive.google.com/…"></div><div class="wide"><label>Nom du fichier</label><input class="field" name="file_name" placeholder="Ordre du jour, compte rendu…"></div><div class="wide"><label>Notes</label><textarea name="notes" rows="2"></textarea></div>`,async v=>{const {error}=await supabase.from('calendar_events').insert({title:v.title,starts_at:v.starts_at,starts_time:v.starts_time||null,ends_time:v.ends_time||null,location:v.location||null,responsible_names:v.responsible_names.split(',').map(x=>x.trim()).filter(Boolean),file_url:v.file_url||null,file_name:v.file_name||null,notes:v.notes||null,created_by:session.user.id});if(error)alert(error.message)});}

function documentRows(rows){
  return rows.length?`<div class="table-wrap"><table><thead><tr><th>Document</th><th>Catégorie</th><th>Saison</th><th>Rôle</th><th></th></tr></thead><tbody>${rows.map(d=>`<tr><td><strong>${esc(d.title)}</strong>${d.file_name?`<small class="table-subline">${esc(d.file_name)}</small>`:''}</td><td>${esc(d.category||'Autre')}</td><td>${esc(d.season||'—')}</td><td>${esc(d.staff_roles?.name||'—')}</td><td><a class="button secondary small" href="${esc(d.file_url)}" target="_blank" rel="noopener">Ouvrir</a></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Aucun document répertorié pour le moment.</div>';
}
async function roleView(roleId){
  const role=roles.find(r=>r.id===roleId);if(!role){activeView='Accueil';return dashboard();}
  const owners=activeAssignments().filter(a=>a.role_id===role.id);
  const [workspaceRes,noteRes]=await Promise.all([
    supabase.from('role_workspaces').select('*').eq('role_id',role.id).eq('season',currentSeason).maybeSingle(),
    supabase.from('role_notes').select('*, profiles(display_name)').eq('role_id',role.id).eq('season',currentSeason).order('created_at',{ascending:false})
  ]);
  const workspace=workspaceRes.data,notes=noteRes.data||[],relatedDocs=documents.filter(d=>d.role_id===role.id),relatedTasks=tasks.filter(t=>t.role_id===role.id);
  shell(roleWorkspacePage({role,season:currentSeason,owners,tasks:relatedTasks,documents:{workspace,related:relatedDocs},notes,esc,taskRows,documentRows}));
  document.querySelector('#role-drive-form').onsubmit=async e=>{e.preventDefault();const drive_url=new FormData(e.target).get('drive_url').trim()||null;const {error}=await supabase.from('role_workspaces').upsert({role_id:role.id,season:currentSeason,drive_url,updated_by:session.user.id},{onConflict:'role_id,season'});if(error){alert(error.message);return;}await bootstrap();activeView=`role:${role.id}`;render();};
  document.querySelector('#role-note-form').onsubmit=async e=>{e.preventDefault();const body=new FormData(e.target).get('body').trim();const {error}=await supabase.from('role_notes').insert({role_id:role.id,season:currentSeason,author_id:session.user.id,body});if(error){alert(error.message);return;}await roleView(role.id);};
  bindTaskPanels();document.querySelectorAll('[data-done]').forEach(c=>c.onchange=()=>setTaskDone(c.dataset.done,c.checked));document.querySelectorAll('[data-edit-task]').forEach(b=>b.onclick=()=>taskModal(tasks.find(t=>t.id===b.dataset.editTask)));
}
function profileRoleCheckboxes(memberId, season){
  const active=staffSeasons.some(x=>x.staff_member_id===memberId&&x.season===season);
  const selected=new Set(active?assignments.filter(a=>a.staff_member_id===memberId&&a.season===season).map(a=>a.role_id):[]);
  const options=assignableRoles();
  return options.length?options.map(r=>`<label class="profile-role"><input type="checkbox" name="role_assignments" value="${season}::${r.id}" ${selected.has(r.id)?'checked':''}><span>${esc(r.name)}</span></label>`).join(''):'<p class="subheading">Aucun rôle n’est encore créé pour ce staff.</p>';
}
function profileView(){
  const member=members.find(m=>m.id===profile.staff_member_id);
  const editableSeasons=[currentSeason,nextSeason];
  const membershipRows=editableSeasons.map(season=>{
    const checked=staffSeasons.some(x=>x.staff_member_id===profile.staff_member_id&&x.season===season);
    return `<section class="season-role-block"><label class="season-toggle"><input type="checkbox" name="member_seasons" value="${season}" data-season-toggle="${season}" ${checked?'checked':''}><strong>Saison ${esc(season)}</strong></label><div class="season-role-options" data-season-options="${season}" ${checked?'':'hidden'}><fieldset class="profile-roles"><legend>Mes rôles pour ${esc(season)}</legend><div data-role-options="${season}">${profileRoleCheckboxes(profile.staff_member_id||'',season)}</div></fieldset></div></section>`;
  }).join('');
  const history=staffSeasons.filter(x=>x.staff_member_id===profile.staff_member_id&&!editableSeasons.includes(x.season)).map(x=>`<span class="tag">${esc(x.season)} · historique</span>`).join(' ');
  const formMarkup=`<form id="profile-form"><label for="profile-name">Nom affiché</label><input class="field" id="profile-name" name="display_name" value="${esc(profile.display_name||member?.name||'')}" placeholder="Prénom ou nom affiché" required>${profile.staff_member_id?`<input type="hidden" name="staff_member_id" value="${profile.staff_member_id}"><div class="profile-linked"><span class="eyebrow">Personne liée au compte</span><strong>${esc(member?.name||'Membre du staff')}</strong><span>${esc(member?.totem||'')}</span></div>`:`<label for="profile-member">Fiche staff</label><select class="field" id="profile-member" name="staff_member_id" required><option value="">Choisir ton nom dans la liste</option>${members.map(m=>`<option value="${m.id}">${esc(m.name)} · ${esc(m.totem||'')}</option>`).join('')}<option value="__new__">Créer une nouvelle fiche staff…</option></select><div class="new-member-fields" id="new-member-fields" hidden><label for="profile-new-name">Prénom et nom</label><input class="field" id="profile-new-name" name="new_member_name"><label for="profile-new-totem">Totem</label><input class="field" id="profile-new-totem" name="new_member_totem"></div>`}<h3 class="season-heading">Mes saisons de staff</h3>${membershipRows}${history?`<div class="profile-history"><span class="eyebrow">Saisons précédentes conservées</span><div>${history}</div></div>`:''}<button class="button" type="submit">Enregistrer mon profil et mes rôles</button><div class="notice" id="profile-notice"></div></form>`;
  shell(profilePage({description:'Choisis les saisons où tu fais partie du staff, puis coche tes rôles pour chacune. Sans inscription à la saison en cours, tu ne figures plus dans l’équipe et tes rôles de cette saison sont retirés.',season:currentSeason,formMarkup}));
  const memberSelect=document.querySelector('#profile-member');
  const refreshMemberOptions=()=>{
    const id=memberSelect?.value||profile.staff_member_id||'';
    document.querySelectorAll('[data-season-toggle]').forEach(toggle=>{
      const checked=staffSeasons.some(x=>x.staff_member_id===id&&x.season===toggle.value);
      if(memberSelect)toggle.checked=checked;
      const box=document.querySelector(`[data-season-options="${toggle.value}"]`);if(box)box.hidden=!toggle.checked;
      const target=document.querySelector(`[data-role-options="${toggle.value}"]`);if(target)target.innerHTML=profileRoleCheckboxes(id,toggle.value);
    });
    const isNew=memberSelect?.value==='__new__';
    const newFields=document.querySelector('#new-member-fields');if(newFields)newFields.hidden=!isNew;
    const newName=document.querySelector('#profile-new-name');if(newName)newName.required=isNew;
    const newTotem=document.querySelector('#profile-new-totem');if(newTotem)newTotem.required=isNew;
  };
  if(memberSelect)memberSelect.onchange=refreshMemberOptions;
  document.querySelectorAll('[data-season-toggle]').forEach(toggle=>toggle.onchange=()=>{const box=document.querySelector(`[data-season-options="${toggle.value}"]`);if(box)box.hidden=!toggle.checked;});
  document.querySelector('#profile-form').onsubmit=async e=>{
    e.preventDefault();
    const form=new FormData(e.target),notice=document.querySelector('#profile-notice');
    let memberId=profile.staff_member_id||form.get('staff_member_id'),memberRecord=members.find(m=>m.id===memberId);
    if(memberId==='__new__'){
      const {data,error}=await supabase.from('staff_members').insert({name:String(form.get('new_member_name')||'').trim(),totem:String(form.get('new_member_totem')||'').trim()||null}).select().single();
      if(error){notice.textContent=error.message;return;}memberRecord=data;memberId=data.id;
    }
    if(!memberId){notice.textContent='Choisis une fiche du staff ou crée-en une.';return;}
    if(!profile.staff_member_id){const {data:other,error}=await supabase.from('profiles').select('id').eq('staff_member_id',memberId).neq('id',session.user.id).maybeSingle();if(error){notice.textContent=error.message;return;}if(other){notice.textContent='Cette personne est déjà associée à un autre compte.';return;}}
    const {error:profileError}=await supabase.from('profiles').update({staff_member_id:memberId,display_name:String(form.get('display_name')||'').trim()||memberRecord?.name||''}).eq('id',session.user.id);
    if(profileError){notice.textContent=profileError.message;return;}
    const selectedSeasons=new Set(form.getAll('member_seasons'));
    const selectedAssignments=form.getAll('role_assignments').map(String);
    for(const season of editableSeasons){
      if(selectedSeasons.has(season)){
        const {error}=await supabase.from('staff_seasons').upsert({staff_member_id:memberId,season},{onConflict:'staff_member_id,season'});if(error){notice.textContent=error.message;return;}
        const roleIds=selectedAssignments.filter(x=>x.startsWith(`${season}::`)).map(x=>x.slice(season.length+2));
        if(roleIds.length){const {error:upsertError}=await supabase.from('role_assignments').upsert(roleIds.map(role_id=>({role_id,staff_member_id:memberId,season})),{onConflict:'role_id,staff_member_id,season'});if(upsertError){notice.textContent=upsertError.message;return;}}
        const old=assignments.filter(a=>a.staff_member_id===memberId&&a.season===season&&!roleIds.includes(a.role_id));
        for(const row of old){const {error:deleteError}=await supabase.from('role_assignments').delete().eq('id',row.id);if(deleteError){notice.textContent=deleteError.message;return;}}
      }else{
        const {error:deleteRolesError}=await supabase.from('role_assignments').delete().eq('staff_member_id',memberId).eq('season',season);if(deleteRolesError){notice.textContent=deleteRolesError.message;return;}
        const {error:deleteSeasonError}=await supabase.from('staff_seasons').delete().eq('staff_member_id',memberId).eq('season',season);if(deleteSeasonError){notice.textContent=deleteSeasonError.message;return;}
      }
    }
    await bootstrap();activeView='Mon profil';render();
  };
}
function roleAssignmentModal(roleId=null){const currentRole=roles.find(r=>r.id===roleId);openModal('Affecter un rôle pour la saison',`<div class="wide"><label>Rôle</label><input class="field" name="role_name" list="role-options" value="${esc(currentRole?.name||'')}" placeholder="Ex. Intendance" required><datalist id="role-options">${roles.map(r=>`<option value="${esc(r.name)}">`).join('')}</datalist></div><div class="wide"><label>Personne(s) responsable(s) cette saison — sélection multiple</label><select name="staff_member_ids" multiple size="7" required>${members.map(m=>`<option value="${m.id}" ${assignments.some(a=>a.role_id===currentRole?.id&&a.staff_member_id===m.id)?'selected':''}>${esc(m.name)} · ${esc(m.totem||'')}</option>`).join('')}</select><small>Garde Ctrl (ou ⌘ sur Mac) pour choisir plusieurs personnes.</small></div>`,async v=>{let role=currentRole||roles.find(r=>r.name.toLowerCase()===v.role_name.trim().toLowerCase());if(role&&role.name!==v.role_name.trim()){const {error}=await supabase.from('staff_roles').update({name:v.role_name.trim()}).eq('id',role.id);if(error)throw new Error(error.message);role={...role,name:v.role_name.trim()};}if(!role){const {data,error}=await supabase.from('staff_roles').insert({name:v.role_name.trim()}).select().single();if(error)throw new Error(error.message);role=data;}const selectedIds=Array.isArray(v.staff_member_ids)?v.staff_member_ids:[v.staff_member_ids].filter(Boolean);if(!selectedIds.length)throw new Error('Choisis au moins une personne.');const {error:insertError}=await supabase.from('role_assignments').upsert(selectedIds.map(staff_member_id=>({role_id:role.id,staff_member_id,season:currentSeason})),{onConflict:'role_id,staff_member_id,season'});if(insertError)throw new Error(insertError.message);if(currentRole){const existing=assignments.filter(a=>a.role_id===role.id&&!selectedIds.includes(a.staff_member_id));for(const old of existing){const {error}=await supabase.from('role_assignments').delete().eq('id',old.id);if(error)throw new Error(error.message);}}});}
function recurringView(){shell(recurrencesPage({templates:taskTemplates,season:currentSeason,esc}));document.querySelector('#add-template').onclick=templateModal;document.querySelector('#generate-recurring').onclick=generateRecurringTasks;}
function templateModal(){openModal('Créer une tâche annuelle',`<div class="wide"><label>Intitulé de la tâche</label><input class="field" name="title" required></div><div><label>Rôle responsable</label><select name="role_id" required><option value="">Choisir un rôle</option>${roles.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></div><div><label>Équipe / pôle</label><input class="field" name="team"></div><div><label>Échéance mois</label><input class="field" type="number" min="1" max="12" name="due_month" placeholder="1 à 12"></div><div><label>Jour du mois</label><input class="field" type="number" min="1" max="31" name="due_day" placeholder="1 à 31"></div><div class="wide"><label>Période conseillée (facultatif)</label><input class="field" name="schedule_hint" placeholder="Ex. Début février"></div><div><label>Priorité</label><select name="priority"><option value="normal">Normale</option><option value="urgent">Urgente</option></select></div>`,async v=>{const {error}=await supabase.from('task_templates').insert({title:v.title,role_id:v.role_id,team:v.team||null,due_month:v.due_month?Number(v.due_month):null,due_day:v.due_day?Number(v.due_day):null,schedule_hint:v.schedule_hint?.trim()||null,priority:v.priority,created_by:session.user.id});if(error)throw new Error(error.message)});}
async function generateRecurringTasks(){const season=currentSeason.split('-').map(Number),yearStart=season[0];let added=0;for(const template of taskTemplates.filter(t=>t.active)){const isWholeStaff=template.staff_roles?.name==='Staff';const owners=isWholeStaff?[{staff_member_id:null}]:activeAssignments().filter(a=>a.role_id===template.role_id);for(const owner of owners){if(tasks.some(t=>t.recurring_template_id===template.id&&t.recurring_season===currentSeason&&t.recurring_assignee_id===owner.staff_member_id))continue;let due_date=null;if(template.due_month){const dueYear=template.due_month>=8?yearStart:(season[1]||yearStart+1);const last=new Date(dueYear,template.due_month,0).getDate();due_date=`${dueYear}-${String(template.due_month).padStart(2,'0')}-${String(Math.min(template.due_day||1,last)).padStart(2,'0')}`;}const member=members.find(m=>m.id===owner.staff_member_id);const {error}=await supabase.from('tasks').insert({title:template.title,team:template.team||template.staff_roles?.name||null,role_id:template.role_id,assignee:isWholeStaff?'Staff':member?.totem||member?.name||null,priority:template.priority,status:'todo',due_date,recurring_template_id:template.id,recurring_season:currentSeason,season:currentSeason,recurring_assignee_id:owner.staff_member_id,created_by:session.user.id});if(error){alert(error.message);return;}added++;}}alert(`${added} tâche${added===1?'':'s'} créée${added===1?'':'s'} pour la saison ${currentSeason}.`);await bootstrap();}

function driveConfigured(){return Boolean(config.googleClientId&&config.googleApiKey&&config.googleAppId);}
function documentsView(){
  const setup=driveConfigured();
  const seasons=[...new Set([currentSeason,...documents.map(d=>d.season).filter(Boolean)])].sort().reverse();
  const drive=`<section class="card"><div class="list-head"><div><h2>Drive du staff</h2><p class="subheading" style="margin-top:6px">Recherche et dépôts dans le dossier partagé. Les nouveaux fichiers sont aussi ajoutés au registre ci-dessous.</p></div><div class="page-actions"><button class="button secondary" id="choose-drive">${config.googleDriveFolderId?'Changer le dossier':'Choisir le dossier'}</button><button class="button" id="upload-drive" ${!config.googleDriveFolderId?'disabled':''}>+ Déposer un fichier</button></div></div>${!setup?`<div class="setup">Pour activer Drive, configure le projet Google Cloud et ses variables dans .env.local / Cloudflare. Consulte la section Google Drive du README.</div>`:''}<div class="filters"><input class="field" id="drive-search" placeholder="Rechercher dans le dossier…"><button class="button secondary" id="search-drive">Rechercher</button></div><div id="drive-results"><div class="empty">${config.googleDriveFolderId?'Lance une recherche pour parcourir le dossier partagé.':'Choisis d’abord le dossier Drive partagé.'}</div></div><div class="notice" id="drive-notice"></div></section>`;
  const catalog=`<section class="card document-catalog"><div class="list-head"><div><h2>Registre des documents</h2><p class="subheading" style="margin-top:6px">Classe les liens par saison et par rôle. Les documents créés depuis Drive s’ajoutent ici.</p></div><button class="button" id="add-document">+ Ajouter un lien</button></div><div class="filters"><select id="document-season"><option value="all">Toutes les saisons</option>${seasons.map(season=>`<option value="${esc(season)}">${esc(season)}</option>`).join('')}</select><select id="document-role"><option value="all">Tous les rôles</option>${roles.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></div><div id="document-list">${documentRows(documents)}</div></section>`;
  shell(documentsPage({drive,catalog,scouts:scoutRegisterPage({scouts,esc})}));
  document.querySelector('#choose-drive').onclick=chooseDriveFolder;
  document.querySelector('#search-drive').onclick=searchDrive;
  document.querySelector('#drive-search').onkeydown=e=>{if(e.key==='Enter')searchDrive()};
  document.querySelector('#upload-drive').onclick=uploadDriveFile;
  document.querySelector('#add-document').onclick=()=>addDocumentModal();
  document.querySelector('#add-scout').onclick=()=>scoutModal();
  document.querySelector('#export-scouts').onclick=()=>downloadScoutsCsv();
  document.querySelector('#import-scouts').onclick=()=>document.querySelector('#scout-csv-file').click();
  document.querySelector('#scout-csv-file').onchange=e=>importScoutsCsv(e.target.files?.[0]);
  document.querySelectorAll('[data-scout]').forEach(button=>button.onclick=()=>scoutModal(scouts.find(s=>s.id===button.dataset.scout)));
  const filterDocuments=()=>{const season=document.querySelector('#document-season').value,role=document.querySelector('#document-role').value;document.querySelector('#document-list').innerHTML=documentRows(documents.filter(d=>(season==='all'||d.season===season)&&(role==='all'||d.role_id===role)));};
  document.querySelector('#document-season').onchange=filterDocuments;document.querySelector('#document-role').onchange=filterDocuments;
}
function downloadScoutsCsv(){const blob=new Blob([serializeScoutsCsv(scouts)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`${cleanFilePart(config.staffName)}_scouts_${currentSeason}.csv`;link.click();URL.revokeObjectURL(url);}
async function importScoutsCsv(file){if(!file)return;const notice=document.querySelector('#scout-import-notice');try{const records=parseCsv(await file.text());let inserted=0,updated=0;for(const record of records){const row={name:record.name,patrol:record.patrol||null,source:record.source||null,status:record.status||'À contacter',notes:record.notes||null,created_by:session.user.id};let query;if(record.id){query=supabase.from('scout_lists').upsert({id:record.id,...row},{onConflict:'id'});updated++;}else{query=supabase.from('scout_lists').insert(row);inserted++;}const {error}=await query;if(error)throw new Error(error.message);}const {data,error}=await supabase.from('scout_lists').select('*').order('created_at',{ascending:false});if(error)throw new Error(error.message);scouts=data||[];documentsView();document.querySelector('#scout-import-notice').textContent=`Import terminé : ${inserted} ajout${inserted===1?'':'s'}, ${updated} mise${updated===1?'':'s'} à jour.`;}catch(error){notice.textContent=error.message||'Impossible de lire ce CSV.';}}
function documentFields(file=null){const url=file?.webViewLink||(file?.id?`https://drive.google.com/open?id=${file.id}`:'');return `<div class="wide"><label>Titre</label><input class="field" name="title" value="${esc(file?.name||'')}" required></div><div><label>Catégorie</label><select name="category">${['Compte rendu','Planning','Matériel','Communication','Scout','Administratif','Autre'].map(x=>`<option>${x}</option>`).join('')}</select></div><div><label>Saison</label><input class="field" name="season" value="${esc(currentSeason)}" placeholder="2026-2027"></div><div class="wide"><label>Rôle associé</label><select name="role_id"><option value="">Aucun rôle spécifique</option>${roles.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></div><div class="wide"><label>${file?'Lien Drive':'Lien Drive ou document'}</label><input class="field" name="file_url" type="url" value="${esc(url)}" ${file?.id?'readonly':''} ${file?.isUpload?'':'required'}></div><div class="wide"><label>Description / repère</label><textarea class="field" name="description" rows="2"></textarea></div>`;}
function addDocumentModal(file=null){openModal(file?'Répertorier le document Drive':'Ajouter un document au registre',documentFields(file),async v=>{const {error}=await supabase.from('staff_documents').insert({title:v.title.trim(),category:v.category,season:v.season.trim()||null,role_id:v.role_id||null,file_name:file?.name||null,drive_file_id:file?.id||null,file_url:v.file_url,description:v.description.trim()||null,created_by:session.user.id});if(error)throw new Error(error.message);});}
function loadGoogleScript(src,test){return new Promise((resolve,reject)=>{if(test()){resolve();return}const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error('Impossible de charger Google Drive.'));document.head.append(s)});}
async function getDriveToken(){
  if(driveToken&&Date.now()<driveTokenExpiresAt-60000)return driveToken;
  await loadGoogleScript('https://accounts.google.com/gsi/client',()=>Boolean(window.google?.accounts?.oauth2));
  const client=google.accounts.oauth2.initTokenClient({client_id:config.googleClientId,scope:'https://www.googleapis.com/auth/drive.file',callback:response=>{if(response.error)drivePickerPromise.reject(new Error(response.error));else{driveToken=response.access_token;driveTokenExpiresAt=Date.now()+Number(response.expires_in||3600)*1000;drivePickerPromise.resolve(driveToken)}}});
  return new Promise((resolve,reject)=>{drivePickerPromise={resolve,reject};client.requestAccessToken({prompt:driveToken?'':'consent'});});
}
async function driveRequest(url,options={}){const token=await getDriveToken();const response=await fetch(url,{...options,headers:{Authorization:`Bearer ${token}`,...options.headers}});if(!response.ok){if(response.status===401){driveToken='';driveTokenExpiresAt=0}throw new Error(`Google Drive a répondu ${response.status}. Vérifie que le dossier a été partagé avec ce compte Google.`)}return response.status===204?null:response.json();}
async function chooseDriveFolder(){
  try{
    await loadGoogleScript('https://apis.google.com/js/api.js',()=>Boolean(window.gapi?.load));
    await new Promise(resolve=>gapi.load('picker',resolve));
    const token=await getDriveToken();
      const picker=new google.picker.PickerBuilder().setAppId(config.googleAppId).setDeveloperKey(config.googleApiKey).setOAuthToken(token).addView(new google.picker.DocsView(google.picker.ViewId.FOLDERS).setSelectFolderEnabled(true)).setCallback(async data=>{if(data.action===google.picker.Action.PICKED){const folder=data.docs?.[0];if(folder){config.googleDriveFolderId=folder.id;driveToken=token;const {error}=await supabase.from('app_settings').upsert({key:'google_drive_folder_id',value:folder.id,updated_by:session.user.id});documentsView();document.querySelector('#drive-notice').textContent=error?`Dossier choisi (${folder.name}), mais impossible de le partager avec les autres chefs : ${error.message}`:`Dossier connecté pour tous les chefs : ${folder.name}`;}}}).build();picker.setVisible(true);
  }catch(error){document.querySelector('#drive-notice').textContent=error.message}
}
async function searchDrive(){
  const results=document.querySelector('#drive-results'),notice=document.querySelector('#drive-notice');
  if(!config.googleDriveFolderId){notice.textContent='Choisis le dossier partagé avant la recherche.';return;}
  results.innerHTML='<div class="empty">Recherche en cours…</div>';
  try{
    const term=document.querySelector('#drive-search').value.trim().replace(/[\\']/g,'');
    const q=`'${config.googleDriveFolderId}' in parents and trashed = false${term?` and name contains '${term}'`:''}`;
    const params=new URLSearchParams({q,fields:'files(id,name,mimeType,modifiedTime,webViewLink,size)',pageSize:'50',orderBy:'name'});
    const {files=[]}=await driveRequest(`https://www.googleapis.com/drive/v3/files?${params}`);
    results.innerHTML=files.length?files.map(f=>{const registered=documents.some(d=>d.drive_file_id===f.id);return `<div class="event-row"><div class="avatar">${f.mimeType==='application/vnd.google-apps.folder'?'📁':'📄'}</div><div class="row-main"><strong>${esc(f.name)}</strong><span>${f.modifiedTime?`Modifié le ${new Intl.DateTimeFormat('fr-BE',{dateStyle:'medium'}).format(new Date(f.modifiedTime))}`:''}${f.size?` · ${Math.ceil(Number(f.size)/1024)} Ko`:''}</span></div><a class="button secondary small" href="${esc(f.webViewLink||`https://drive.google.com/open?id=${f.id}`)}" target="_blank" rel="noopener">Ouvrir</a>${registered?' <span class="tag">Au registre</span>':`<button class="button secondary small" data-register-drive="${esc(f.id)}">Répertorier</button>`}</div>`}).join(''):'<div class="empty">Aucun fichier trouvé dans ce dossier.</div>';
    results.querySelectorAll('[data-register-drive]').forEach(button=>button.onclick=()=>addDocumentModal(files.find(f=>f.id===button.dataset.registerDrive)));
    notice.textContent='';
  }catch(error){results.innerHTML='<div class="empty">La recherche Drive a échoué.</div>';notice.textContent=error.message;}
}
function cleanFilePart(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'document';}
function formatDriveFileName(originalName){const dot=originalName.lastIndexOf('.'),ext=dot>0?originalName.slice(dot).toLowerCase():'',raw=dot>0?originalName.slice(0,dot):originalName;return `${todayISO()}_${cleanFilePart(config.staffName)}_${cleanFilePart(raw)}${ext}`;}
function uploadDriveFile(){
  const input=document.createElement('input');input.type='file';
  input.onchange=()=>{
    const file=input.files?.[0];if(!file)return;
    const fileName=formatDriveFileName(file.name);
    openModal('Déposer et classer un document',documentFields({name:file.name,isUpload:true}),async v=>{
      const metadata={name:fileName,parents:[config.googleDriveFolderId]};
      const boundary='staff_drive_upload_boundary';
      const body=new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${file.type||'application/octet-stream'}\r\n\r\n`,file,`\r\n--${boundary}--`]);
      const uploaded=await driveRequest('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${boundary}`},body});
      const {error}=await supabase.from('staff_documents').insert({title:v.title.trim(),category:v.category,season:v.season.trim()||null,role_id:v.role_id||null,file_name:uploaded.name||fileName,drive_file_id:uploaded.id,file_url:uploaded.webViewLink||`https://drive.google.com/open?id=${uploaded.id}`,description:v.description.trim()||null,created_by:session.user.id});
      if(error)throw new Error(`Le fichier est dans Drive, mais son inscription au registre a échoué : ${error.message}`);
    });
  };
  input.click();
}

start().catch(e=>renderLogin(e.message));
