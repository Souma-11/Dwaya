/**
 * Planificateur interne des rappels (F4).
 *
 * Un seul minuteur est cree pour tout le processus : les appels repetes a
 * `startRappelScheduler` sont sans effet. En hebergement avec mise en veille,
 * la route interne `POST /api/internal/cron/rappels` reste disponible pour un
 * planificateur externe.
 */
import { runRappelsDues } from './rappelService';

/** Intervalle par defaut entre deux cycles (30 s : granularite < 2 min). */
const DEFAULT_INTERVAL_MS = 30_000;
/** Intervalle minimal accepte pour eviter une boucle trop agressive. */
const MIN_INTERVAL_MS = 5_000;

let timer: NodeJS.Timeout | null = null;
let enCours = false;

function resolveIntervalMs(): number {
  const raw = Number(process.env.RAPPEL_SCHEDULER_INTERVAL_MS);
  if (!Number.isFinite(raw) || raw <= 0) {
    return DEFAULT_INTERVAL_MS;
  }
  return Math.max(MIN_INTERVAL_MS, Math.floor(raw));
}

async function tick(): Promise<void> {
  if (enCours) {
    return;
  }
  enCours = true;
  try {
    const result = await runRappelsDues();
    if (result.dejaEnCours) {
      return;
    }
    if (result.envoyes > 0 || result.echecs > 0 || result.tokensInvalides > 0) {
      console.log(
        `[Rappels] cycle termine : ${result.envoyes} envoye(s), ` +
          `${result.echecs} echec(s), ${result.tokensInvalides} token(s) invalide(s), ` +
          `${result.marqueesAPrendre} prise(s) A_PRENDRE (${result.dureeMs} ms).`,
      );
    }
  } catch (error) {
    console.error(
      '[Rappels] cycle en erreur :',
      error instanceof Error ? error.message : 'erreur inconnue',
    );
  } finally {
    enCours = false;
  }
}

/** Demarre le minuteur interne s'il n'est pas deja actif. */
export function startRappelScheduler(): boolean {
  if (timer) {
    return false;
  }
  if (process.env.RAPPEL_SCHEDULER_ENABLED === 'false') {
    console.log('[Rappels] planificateur interne desactive (RAPPEL_SCHEDULER_ENABLED=false).');
    return false;
  }

  const intervalMs = resolveIntervalMs();
  timer = setInterval(() => {
    void tick();
  }, intervalMs);
  // Le minuteur ne doit pas empecher l'arret propre du processus.
  timer.unref?.();
  console.log(`[Rappels] planificateur interne actif (intervalle ${intervalMs} ms).`);

  // Premier cycle rapidement apres le demarrage, sans bloquer l'ecoute HTTP.
  setTimeout(() => {
    void tick();
  }, 1_000).unref?.();

  return true;
}

/** Arrete le minuteur interne. */
export function stopRappelScheduler(): void {
  if (!timer) {
    return;
  }
  clearInterval(timer);
  timer = null;
}

/** Vrai si le minuteur interne tourne. */
export function isRappelSchedulerRunning(): boolean {
  return timer !== null;
}
