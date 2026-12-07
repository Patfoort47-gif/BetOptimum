// Les signaux locaux ne contiennent ni données de compte ni détails du ticket.
// Une intégration de mesure peut les écouter après consentement.
export function emitMeasurementEvent(name) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function')
    window.dispatchEvent(new Event(`pronosafe:${name}`));
}
