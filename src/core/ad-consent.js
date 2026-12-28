export function setupAds(doc) {
  const box = doc.querySelector('#ad-choice');
  const url = doc.querySelector('meta[name="advertising-script"]')?.content;
  if (!box || !url) return;
  const key = 'pronosafe-ads-v1';
  const status = box.querySelector('p');
  let active = false;
  function apply(allowed) {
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
      return localStorage.getItem(key) === 'yes';
    } catch {
      return false;
    }
  }
  apply(read());
  window.addEventListener('pageshow', () => apply(read()));
  window.addEventListener('storage', (event) => {
    if (!event.key || event.key === key) apply(read());
  });
  box.addEventListener('click', (event) => {
    const choice = event.target.closest('[data-ads]')?.dataset.ads;
    if (!choice) return;
    try {
      localStorage.setItem(key, choice);
    } catch {
      status.textContent =
        'Stockage bloqué. Pour retirer un accord antérieur, effacez la préférence publicitaire dans votre navigateur.';
      return;
    }
    apply(choice === 'yes');
  });
}
