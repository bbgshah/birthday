type Settings = { mode: number; audio: string; display: string; extOK: boolean | null };
type Setup = { mode?: number; st?: { a?: { k: string }; d?: { k: string } }; extOK?: boolean | null };

const settings: Settings = { mode: 0, audio: "stereo", display: "sdr", extOK: null };
try { Object.assign(settings, JSON.parse(sessionStorage.getItem("kitty-bridge") ?? "{}")); } catch { /* storage may be unavailable */ }

export const displayBridge = {
  settings,
  peak(mode = settings.mode) { return [1, 2.4, 3.4][mode] ?? 1; },
  sync(setup: Setup = {}) {
    if (typeof setup.mode === "number") settings.mode = setup.mode;
    if (setup.st) {
      settings.audio = setup.st.a?.k ?? "stereo";
      settings.display = setup.st.d?.k ?? "sdr";
    }
    if (setup.extOK !== undefined) settings.extOK = setup.extOK;
    try { sessionStorage.setItem("kitty-bridge", JSON.stringify(settings)); } catch { /* storage may be unavailable */ }
    return settings;
  },
};

(window as Window & { KittyBridge?: typeof displayBridge }).KittyBridge = displayBridge;
