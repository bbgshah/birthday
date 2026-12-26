import './game.css';
import './home-hub.css';
import { ColorManagement } from 'three';
import type {StartupStage} from "./startup-progress.ts";
import type { DisplayFormat } from './av-onboarding';

// Existing scene colors were authored as linear values.
ColorManagement.enabled = false;

export async function startGame(name: string, save: { st: { a: { k: string }; d: { k: DisplayFormat } }; resume: unknown; signal?:AbortSignal; progress?:(stage:StartupStage)=>void }) {
  window.dispatchEvent(new Event("mansion:entry-start"));
  // Preferences must exist before the room module loads.
  await import('./prefs');
  const [{ startWakeUp }, { startParty }] = await Promise.all([
    import('./rooms/runtime'),
    import('./net'),
    import('./phone').then(() => import('./phoneos')),
  ]);

  save.signal?.throwIfAborted();save.progress?.("renderer");
  // Load the desktop OS on the first monitor tap, then replay the tap to power it on.
  window.addEventListener('room:computer', () => {
    void import('./windows').then(() => window.dispatchEvent(new CustomEvent('room:computer')));
  }, { once: true });

  startParty(name);
  document.querySelector<HTMLElement>('#wake')!.style.display = 'block';
  await startWakeUp({ ...save, mode: Number(save.st.d.k !== 'sdr') });
  save.signal?.throwIfAborted();save.progress?.("ready");
  window.dispatchEvent(new Event("mansion:entry-complete"));
}
