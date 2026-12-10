// Intégration Google Drive : jeton OAuth, requêtes REST, nommage des fichiers envoyés.
import { config } from '../config/staff.config.js';
import { cleanFilePart } from './files.js';
import { todayISO } from './dates.js';
let driveToken = '', driveTokenExpiresAt = 0, drivePickerPromise;
export function setDriveToken(token) { driveToken = token; }

export function driveConfigured(){return Boolean(config.googleClientId&&config.googleApiKey&&config.googleAppId);}

export function loadGoogleScript(src,test){return new Promise((resolve,reject)=>{if(test()){resolve();return}const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error('Impossible de charger Google Drive.'));document.head.append(s)});}

export async function getDriveToken(){
  if(driveToken&&Date.now()<driveTokenExpiresAt-60000)return driveToken;
  await loadGoogleScript('https://accounts.google.com/gsi/client',()=>Boolean(window.google?.accounts?.oauth2));
  const client=google.accounts.oauth2.initTokenClient({client_id:config.googleClientId,scope:'https://www.googleapis.com/auth/drive.file',callback:response=>{if(response.error)drivePickerPromise.reject(new Error(response.error));else{driveToken=response.access_token;driveTokenExpiresAt=Date.now()+Number(response.expires_in||3600)*1000;drivePickerPromise.resolve(driveToken)}}});
  return new Promise((resolve,reject)=>{drivePickerPromise={resolve,reject};client.requestAccessToken({prompt:driveToken?'':'consent'});});
}

export async function driveRequest(url,options={}){const token=await getDriveToken();const response=await fetch(url,{...options,headers:{Authorization:`Bearer ${token}`,...options.headers}});if(!response.ok){if(response.status===401){driveToken='';driveTokenExpiresAt=0}throw new Error(`Google Drive a répondu ${response.status}. Vérifie que le dossier a été partagé avec ce compte Google.`)}return response.status===204?null:response.json();}

export function formatDriveFileName(originalName){const dot=originalName.lastIndexOf('.'),ext=dot>0?originalName.slice(dot).toLowerCase():'',raw=dot>0?originalName.slice(0,dot):originalName;return `${todayISO()}_${cleanFilePart(config.staffName)}_${cleanFilePart(raw)}${ext}`;}
