// Utilitaires de fichiers : échappement CSV, téléchargement, nettoyage de noms.

export function csvEscapeCell(value){return `"${String(value??'').replace(/"/g,'""')}"`;}

export function downloadText(text,filename,type){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();URL.revokeObjectURL(url);}

export function cleanFilePart(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'document';}
