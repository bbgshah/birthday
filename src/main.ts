import { ColorManagement } from 'three';

// Existing scene colors were authored as linear values.
ColorManagement.enabled = false;

export async function startGame(name: string, save: { mode: number; st: unknown; resume: unknown; extOK?: boolean | null }) {
  // Preferences and the shared bridge must exist before the room module loads.
  await import('./prefs');
  await import('./bridge');
  const { startWakeUp } = await import('./rooms/runtime');
  await import('./phone');
  await import('./phoneos');
  await import('./hdrui');
  const { startParty } = await import('./net');

  // Load the desktop OS on the first monitor tap, then replay the tap to power it on.
  window.addEventListener('room:computer', () => {
    void import('./windows').then(() => window.dispatchEvent(new CustomEvent('room:computer')));
  }, { once: true });

  startParty(name);
  document.querySelector<HTMLElement>('#wake')!.style.display = 'block';
  await startWakeUp(save);
}
