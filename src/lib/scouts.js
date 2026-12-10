// Règles pures sur les scouts : couleurs de patrouille, années, dates, colonnes Excel.

export function patrolColor(gender){return gender==='girls'?'#b76585':'#397ba4';}

export function normalizeScoutYear(value){const match=String(value||'').trim().toUpperCase().match(/^ECLAI[\s-]*([1-4])$/);return match?`ECLAI-${match[1]}`:null;}

export function nextScoutYear(group){const value=normalizeScoutYear(group);const progression={'ECLAI-1':'ECLAI-2','ECLAI-2':'ECLAI-3','ECLAI-3':'ECLAI-4'};return progression[value]||null;}

export function normalizeScoutBirthDate(value){if(!value)return null;const text=String(value).trim();if(/^\d{4}-\d{2}-\d{2}$/.test(text))return text;const dmy=text.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{2}|\d{4})$/);if(dmy){const year=dmy[3].length===2?`20${dmy[3]}`:dmy[3];return `${year}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`;}return null;}

export function excelColumn(index){let n=index+1,label='';while(n){const rem=(n-1)%26;label=String.fromCharCode(65+rem)+label;n=Math.floor((n-1)/26);}return label;}

export function attendanceLabel(status){return status==='present'?'Présent':status==='absent'?'Absent':status==='excused'?'Excusé':'À noter';}
