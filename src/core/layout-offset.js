export function initHeaderOffset() {
  if (typeof window === 'undefined') return;
  const header = document.querySelector('.topbar');
  if (!header) return;
  let previous;
  const update = (height) => {
    const next = Math.ceil(height) + 12;
    if (previous === next) return;
    previous = next;
    document.documentElement.style.setProperty('--header-offset', next + 'px');
  };
  const measure = () => update(header.getBoundingClientRect().height);
  if (typeof ResizeObserver !== 'undefined') {
    // Réutiliser la mesure du navigateur, déjà disponible après la mise en page.
    new ResizeObserver(([entry]) => {
      const height = entry?.borderBoxSize?.[0]?.blockSize;
      if (Number.isFinite(height)) update(height);
      else measure();
    }).observe(header, { box: 'border-box' });
  } else {
    measure();
    window.addEventListener('resize', measure);
  }
}
