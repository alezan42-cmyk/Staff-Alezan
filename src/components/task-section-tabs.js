export function taskSectionTabs(active) {
  return `<div class="section-tabs" role="tablist" aria-label="Tâches"><button type="button" role="tab" data-task-section="TODO" class="${active === 'TODO' ? 'active' : ''}" aria-selected="${active === 'TODO'}">TODO</button><button type="button" role="tab" data-task-section="Récurrences" class="${active === 'Récurrences' ? 'active' : ''}" aria-selected="${active === 'Récurrences'}">Récurrences</button></div>`;
}
