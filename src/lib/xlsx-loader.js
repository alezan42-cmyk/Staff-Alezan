// Chargement paresseux de SheetJS (uniquement lors d'un import/export Excel).
let xlsxLoader;

export function loadXlsxLibrary(){if(window.XLSX)return Promise.resolve(window.XLSX);if(!xlsxLoader){xlsxLoader=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';script.onload=()=>resolve(window.XLSX);script.onerror=()=>reject(new Error('Impossible de charger le lecteur XLSX. Vérifie la connexion internet.'));document.head.append(script);});}return xlsxLoader;}
