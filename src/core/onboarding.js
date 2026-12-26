const steps = [
  {
    title: 'Comprendre l’analyse d’un match',
    text: 'Dans Matchs, ouvrez la fiche d’une rencontre pour consulter la forme des équipes et leurs statistiques. Sur la carte du match, la probabilité est une estimation du modèle. La cote indique le montant total théorique rendu pour 1 € fictif si la sélection réussit.',
    action: 'Voir les matchs',
    target: '#explore-today'
  },
  {
    title: 'Composer une simulation virtuelle',
    text: 'Ajoutez une sélection dont la cote est disponible, puis ouvrez Mon ticket. Choisissez un montant fictif et confirmez la simulation. Vous pouvez commencer en mode invité avec 1 000 € fictifs.',
    action: 'Voir le calendrier',
    target: '#explore-today'
  },
  {
    title: 'Retrouver votre simulation',
    text: 'Dans « Mes tickets », suivez vos sélections et consultez les résultats après le match. En mode invité, ils restent sur cet appareil si la sauvegarde locale est disponible. Un compte permet d’en sauvegarder une copie privée pour la retrouver sur un autre appareil.',
    action: 'Voir mes tickets',
    target: '[data-tab="bankroll"]'
  },
  {
    title: 'Consulter les résultats du modèle',
    text: 'L’onglet « Résultats modèle » présente les résultats des pronostics de PronoSafe. Vous pouvez filtrer par période et lire les explications des indicateurs. Les résultats passés ne garantissent pas ceux des prochains matchs.',
    action: 'Voir les résultats du modèle',
    target: '[data-tab="predictions"]'
  }
];
export function initOnboarding(root, { initialSeen = false, onSeen = () => {} } = {}) {
  if (!root) return;
  const key = 'betoptimum-onboarding-seen';
  // La présentation est disponible sur demande dans Aide, sans repousser les matchs.
  root.hidden = true;
  const dialog = document.createElement('dialog');
  dialog.className = 'tutorial-dialog';
  dialog.setAttribute('aria-labelledby', 'tutorial-title');
  dialog.innerHTML =
    '<form method="dialog"><button class="button ghost" aria-label="Fermer le tutoriel">Fermer</button></form><p data-tutorial-progress class="eyebrow"></p><h2 id="tutorial-title"></h2><p data-tutorial-text></p><button class="button secondary" data-tutorial-action></button><div class="hero-actions"><button class="button ghost" data-tutorial-prev>Précédent</button><button class="button primary" data-tutorial-next>Suivant</button></div>';
  document.body.append(dialog);
  let index = 0,
    opener = null;
  const render = () => {
    const step = steps[index];
    dialog.querySelector('[data-tutorial-progress]').textContent =
      `Étape ${index + 1} sur ${steps.length}`;
    dialog.querySelector('h2').textContent = step.title;
    dialog.querySelector('[data-tutorial-text]').textContent = step.text;
    dialog.querySelector('[data-tutorial-action]').textContent = step.action;
    dialog.querySelector('[data-tutorial-prev]').disabled = index === 0;
    dialog.querySelector('[data-tutorial-next]').textContent =
      index === steps.length - 1 ? 'Terminer' : 'Suivant';
  };
  const remember = () => {
    try {
      localStorage.setItem(key, '1');
    } catch {}
    root.hidden = true;
    onSeen();
  };
  const finish = () => {
    remember();
    dialog.close();
  };
  document.addEventListener('click', (event) => {
    const launch = event.target.closest('[data-tutorial-launch]');
    if (launch) {
      const parent = launch.closest('dialog');
      parent?.close();
      opener = parent ? document.activeElement : launch;
      index = 0;
      render();
      dialog.showModal();
      dialog.querySelector('h2').tabIndex = -1;
      dialog.querySelector('h2').focus();
    }
    if (event.target.closest('[data-onboarding-dismiss]')) remember();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-tutorial-next]')) {
      if (index === steps.length - 1) finish();
      else {
        index++;
        render();
      }
    } else if (event.target.closest('[data-tutorial-prev]')) {
      index = Math.max(0, index - 1);
      render();
    } else if (event.target.closest('[data-tutorial-action]')) {
      const target = document.querySelector(steps[index].target);
      if (target) opener = null;
      finish();
      if (target?.id !== 'discover-matches') target?.focus({ preventScroll: true });
      target?.click();
    }
  });
  dialog.addEventListener('close', () => {
    opener?.focus({ preventScroll: true });
  });
}
