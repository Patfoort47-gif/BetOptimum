export function setupAds(doc) {
  const box = doc.querySelector('#ad-choice');
  const url = doc.querySelector('meta[name="advertising-script"]')?.content;
  if (!box || !url) return;
  const key = 'pronosafe-ads-v1';
  const status = box.querySelector('p');
  const banner = doc.createElement('section');
  banner.className = 'audience-consent ad-consent';
  banner.setAttribute('aria-labelledby', 'ad-consent-title');
  banner.innerHTML = `
    <h2 id="ad-consent-title">Publicité Google AdSense</h2>
    <p>Autorisez-vous Google à utiliser votre adresse IP, des cookies et des identifiants pour diffuser et mesurer des annonces ? Ce choix est indépendant de la mesure d’audience. Vous pouvez le modifier dans les préférences publicitaires ou dans « Cookies et stockage ». <a href="/confidentialite/#stockage">En savoir plus</a></p>
    <div class="audience-consent-actions">
      <button type="button" class="button secondary" data-ads="no">Refuser</button>
      <button type="button" class="button secondary" data-ads="yes">Autoriser</button>
    </div>
    `;
  doc.body.append(banner);
  let active = false;
  function apply(choice) {
    banner.hidden = choice === 'yes' || choice === 'no';
    const allowed = choice === 'yes';
    status.textContent = allowed ? 'AdSense autorisé.' : 'AdSense désactivé.';
    if (active && !allowed) return location.reload();
    if (!allowed || active) return;
    active = true;
    const script = doc.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = url;
    doc.head.append(script);
  }
  function read() {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  apply(read());
  window.addEventListener('pageshow', () => apply(read()));
  window.addEventListener('storage', (event) => {
    if (!event.key || event.key === key) apply(read());
  });
  function choose(event) {
    const choice = event.target.closest('[data-ads]')?.dataset.ads;
    if (choice !== 'yes' && choice !== 'no') return;
    try {
      localStorage.setItem(key, choice);
    } catch {
      status.textContent =
        'Stockage bloqué. Pour retirer un accord antérieur, effacez la préférence publicitaire dans votre navigateur.';
      if (!active) banner.hidden = true;
      return;
    }
    apply(choice);
  }
  box.addEventListener('click', choose);
  banner.addEventListener('click', choose);
}
