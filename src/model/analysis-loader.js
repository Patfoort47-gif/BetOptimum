import { analyseMatch, hasAnalysis, primeAnalysis } from './model.js';
async function cooperative(matches) {
  for (let i = 0; i < matches.length; i++) {
    analyseMatch(matches[i]);
    if (i + 1 < matches.length) await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
export async function prepareAnalyses(input, { WorkerClass = globalThis.Worker } = {}) {
  const matches = input.filter((match) => !hasAnalysis(match));
  if (!matches.length) return;
  // Une seule journée riche en marchés suffit à bloquer le fil principal.
  const heavy = matches.some((m) => Object.keys(m.odds ?? {}).length >= 50);
  if (!WorkerClass || (matches.length < 3 && !heavy)) return cooperative(matches);
  let worker;
  try {
    worker = new WorkerClass(new URL('./analysis-worker.js', import.meta.url), { type: 'module' });
  } catch {
    return cooperative(matches);
  }
  await new Promise((resolve) => {
    let finished = false;
    const finish = async (results) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      worker.terminate();
      if (results) {
        for (let i = 0; i < matches.length; i++) {
          primeAnalysis(matches[i], results[i]);
          if (i % 10 === 9) await new Promise((resolve) => setTimeout(resolve, 0));
        }
      } else await cooperative(matches);
      resolve();
    };
    const timer = setTimeout(() => finish(), 15000);
    worker.onmessage = ({ data }) =>
      finish(data.results?.length === matches.length ? data.results : null);
    worker.onerror = () => finish();
    try {
      worker.postMessage(matches);
    } catch {
      finish();
    }
  });
}
