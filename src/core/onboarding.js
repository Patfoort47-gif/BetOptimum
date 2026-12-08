const steps = [
  {
    title: 'Lire les pronostics',
    text: 'Sur Matchs, comparez la confiance estimée, la cote et les statistiques. Une forte probabilité n’est jamais une garantie. Les cotes jouables exigent dix bookmakers par sélection.',
    action: 'Consulter les matchs',
    tab: 'matches'
  },
  {
    title: 'Composer votre ticket virtuel',
    text: 'Touchez une cote disponible pour ajouter votre choix au ticket. Ouvrez Ticket sur mobile, indiquez votre mise fictive et simulez sans compte. Le mode invité commence avec 1 000 € fictifs.',
    action: 'Préparer mon ticket',
    tab: 'matches'
  },
  {
    title: 'Suivre votre progression',
    text: 'La rubrique Mes simulations affiche vos tickets et votre bankroll virtuelle. En mode invité, vos tickets restent sur cet appareil. Un compte permet de sauvegarder votre simulation et de placer des paris certifiés par le serveur. Résultats du modèle présente le bilan public des pronostics : il est distinct de vos propres paris.',
    action: 'Consulter les résultats du modèle',
    tab: 'predictions'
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
    '<form method="dialog"><button class="button ghost" aria-label="Fermer le tutoriel">Fermer</button></form><p data-tutorial-progress class="eyebrow"></p><h2 id="tutorial-title"></h2><p data-tutorial-text></p><button class="button secondary" data-tutorial-action></button><label class="switch-line"><input type="checkbox" data-tutorial-hide>Ne plus afficher la présentation d’accueil</label><div class="hero-actions"><button class="button ghost" data-tutorial-prev>Précédent</button><button class="button primary" data-tutorial-next>Suivant</button></div>';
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
      const tab = steps[index].tab;
      finish();
      document.querySelector(`[data-open-tab="${tab}"]`)?.click();
    }
  });
  dialog.addEventListener('close', () => {
    opener?.focus({ preventScroll: true });
  });
}
