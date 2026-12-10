// Chargement paresseux de SheetJS (uniquement lors d'un import/export Excel).
// La bibliothèque est une dépendance npm locale (aucun CDN, donc rien à autoriser dans la CSP).
let xlsxLoader;

export function loadXlsxLibrary(){
  if(!xlsxLoader){
    xlsxLoader=import('xlsx').then(mod=>mod.default?.utils?mod.default:mod).catch(()=>{xlsxLoader=null;throw new Error('Impossible de charger le lecteur XLSX.');});
  }
  return xlsxLoader;
}
