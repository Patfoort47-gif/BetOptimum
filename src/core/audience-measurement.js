const measurementId = 'G-H4X8MPJ9V9';
const storageKey = 'pronosafe:audience-choice';
const optOutKey = `ga-disable-${measurementId}`;
const preferenceLifetime = 180 * 24 * 60 * 60;
const productEvents = [
  'analysis_view',
  'simulation_create',
  'simulation_save',
  'result_view',
  'sign_up',
  'account_confirm',
  'add_to_favorites',
  'share'
];
let active = false;
let sendEvent = null;
let currentChoice = readChoice();

function readChoice() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.until > Date.now() && ['allow', 'deny'].includes(saved.value)) return saved.value;
  } catch {
    // Sans stockage, la mesure reste désactivée tant que la personne n'a pas choisi.
  }
  return null;
}

function startMeasurement() {
  if (active) return;
  active = true;
  window[optOutKey] = false;
  const queue = (window.dataLayer ||= []);
  function tag() {
    queue.push(arguments);
  }
  const advertising = {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  };
  const canonical = new URL(document.querySelector('link[rel="canonical"]')?.href ?? location.href);
  const page = {
    page_location: new URL(canonical.pathname, canonical.origin).href,
    page_referrer: document.referrer ? new URL(document.referrer).origin : '',
    page_title: document.title
  };
  sendEvent = (name, params = {}) =>
    tag('event', name, { ...page, ...params, send_to: measurementId });
  tag('consent', 'default', { ...advertising, analytics_storage: 'granted' });
  tag('js', new Date());
  tag('config', measurementId, {
    ...page,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_prefix: 'pronosafe',
    cookie_expires: preferenceLifetime,
    cookie_update: false
  });
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  sendEvent('page_view', { display_mode: standalone ? 'standalone' : 'browser' });
  const script = document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'origin';
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.append(script);
}

function stopMeasurement() {
  window[optOutKey] = true;
  sendEvent = null;
  if (!active) return;
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim();
    if (/^pronosafe_ga(?:_|$)/.test(name)) {
      document.cookie = `${name}=; Max-Age=0; Path=/`;
      document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${location.hostname}`;
    }
  }
  location.reload();
}

const banner = document.createElement('section');
banner.className = 'audience-consent';
banner.setAttribute('aria-labelledby', 'audience-consent-title');
banner.hidden = currentChoice !== null;
banner.innerHTML = `
  <h2 id="audience-consent-title">Mesure d’audience</h2>
  <p>Autorisez Google Analytics à mesurer les visites de PronoSafe. Vous pouvez modifier votre choix à tout moment. <a href="/confidentialite/#mesure-audience">Confidentialité</a></p>
  <div class="audience-consent-actions">
    <button type="button" class="button secondary" data-audience-choice="deny">Refuser</button>
    <button type="button" class="button secondary" data-audience-choice="allow">Accepter</button>
  </div>`;
document.body.append(banner);

let opener;
for (const trigger of document.querySelectorAll('[data-audience-preferences]')) {
  trigger.hidden = false;
  trigger.addEventListener('click', () => {
    opener = trigger;
    banner.hidden = false;
    banner.querySelector('button').focus();
  });
}

banner.addEventListener('click', (event) => {
  const button = event.target.closest('[data-audience-choice]');
  if (!button) return;
  currentChoice = button.dataset.audienceChoice;
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ value: currentChoice, until: Date.now() + preferenceLifetime * 1000 })
    );
  } catch {
    // Le choix s'applique à la page même quand le stockage est indisponible.
  }
  banner.hidden = true;
  opener?.focus();
  opener = null;
  if (currentChoice === 'allow') startMeasurement();
  else stopMeasurement();
});

window.addEventListener('storage', (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  currentChoice = readChoice();
  banner.hidden = currentChoice !== null;
  if (currentChoice === 'allow') startMeasurement();
  else stopMeasurement();
});

for (const name of productEvents) {
  window.addEventListener(`pronosafe:${name}`, () => {
    if (currentChoice === 'allow' && !window[optOutKey]) sendEvent?.(name);
  });
}

if (currentChoice === 'allow') startMeasurement();
else window[optOutKey] = true;
