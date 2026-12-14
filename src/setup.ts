const PARTY_KEY = 'birthday-party';
const SAVE_KEY = 'birthday-save1';
// The PIN gates the public site's entry screen.
const PIN_HASH = '184fb349ba346443919db20ea9b26701bbf38fe6dd7ef9673e0d312bc1a1bc0c';

const splash = document.querySelector<HTMLElement>('#cur')!;
const gate = document.querySelector<HTMLElement>('#party-gate')!;
const pin = gate.querySelector<HTMLInputElement>('#party-pin')!;
const slots = gate.querySelectorAll<HTMLElement>('.pin-slot');
const pinStatus = gate.querySelector<HTMLElement>('#pin-status')!;
const user = gate.querySelector<HTMLInputElement>('#party-user')!;
const username = () => {
  const value = user.value.trim().replace(/^@/, '').toLowerCase();
  return /^[a-z0-9_.]{1,15}$/.test(value) ? `@${value}` : '';
};
const pause = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

function displayPin(digits: string) {
  slots.forEach((slot, index) => {
    slot.textContent = digits[index] ?? '';
    slot.classList.toggle('next', index === digits.length);
  });
}

const matchesPin = async (value: string) => {
  if (!/^\d{6}$/.test(value)) return false;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('') === PIN_HASH;
};

async function savedName() {
  try {
    const saved = JSON.parse(localStorage.getItem(PARTY_KEY) ?? 'null');
    const name = typeof saved?.name === 'string' ? saved.name.trim().slice(0, 16) : '';
    if (name.startsWith('@') && (saved.verified === true || await matchesPin(saved.pin))) return name;
  } catch { /* storage may be unavailable */ }
  return '';
}

function loadGameSave() {
  const defaults = { v: 1, avConfigured: false, extOK: null as boolean | null, mode: 0, st: { a: { k: 'stereo' }, d: { k: 'sdr' } }, room: null };
  try {
    const save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    if (save?.v === 1) {
      const mode = save.st?.d?.k === 'hlg' ? 0 : save.mode | 0;
      const display = mode ? save.st?.d : defaults.st.d;
      const format = save.st?.a?.k;
      const audio = format === 'ddp' ? { k: 'atmos' } : format && format !== 'pcm' ? save.st.a : defaults.st.a;
      const avConfigured = save.avConfigured === true || Boolean(
        (save.st?.a && save.st?.d && (save.st.a.n || save.st.d.n)) || (format && format !== 'stereo') || mode
      );
      return { ...defaults, avConfigured, extOK: typeof save.extOK === 'boolean' ? save.extOK : null, mode, st: { a: audio, d: display ?? defaults.st.d }, room: save.room };
    }
  } catch { /* storage may be unavailable */ }
  return defaults;
}

async function finishSetup(name: string, firstVisit = false) {
  gate.hidden = true;
  try {
    localStorage.setItem(PARTY_KEY, JSON.stringify({ verified: true, name }));
  } catch { /* storage may be unavailable */ }

  const save = loadGameSave();
  try {
    if (firstVisit) {
      // Play the bow in and out once before the format screens.
      splash.classList.remove('open');
      splash.hidden = false;
      await pause(1600);
      splash.classList.add('open');
      await pause(950);
      splash.hidden = true;
    }
    if (!save.avConfigured) {
      splash.hidden = true;
      const { chooseFormats } = await import('./av-onboarding');
      const selected = await chooseFormats();
      save.st = selected.st;
      save.mode = selected.mode;
      save.extOK = selected.extOK;
    }

    splash.classList.remove('open');
    splash.hidden = false;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, avConfigured: true }));
    } catch { /* storage may be unavailable */ }

    // Give the bow a frame before importing and building the mansion.
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const { startGame } = await import('./main');
    await startGame(name, { mode: save.mode, st: save.st, resume: save.room, extOK: save.extOK });
  } catch (error) {
    document.querySelector<HTMLElement>('#av-setup')!.hidden = true;
    console.error('Game startup failed', error);
    document.querySelector<HTMLElement>('#wake')!.style.display = 'block';
    const hint = document.querySelector<HTMLElement>('#hint')!;
    if (!hint.textContent) hint.textContent = 'The mansion could not load. Reload to try again.';
    hint.style.opacity = '1';
  } finally {
    splash.classList.add('open');
    window.setTimeout(() => { splash.hidden = true; }, 950);
  }
}

async function enter() {
  const name = await savedName();
  if (name) {
    void finishSetup(name);
    return;
  }

  splash.hidden = true;
  gate.hidden = false;
  let attempt = 0;
  user.focus();
  user.addEventListener('keydown', event => { if (event.key === 'Enter') pin.focus(); });
  // A PIN typed before the username is checked once the username is filled in.
  user.addEventListener('change', () => { if (pin.value.length === slots.length) pin.dispatchEvent(new Event('input')); });
  pin.addEventListener('input', async () => {
    const current = ++attempt;
    const digits = pin.value.replace(/[^0-9]/g, '').slice(0, slots.length);
    pin.value = digits;
    displayPin(digits);
    pin.removeAttribute('aria-invalid');
    pinStatus.textContent = '';
    if (digits.length < slots.length) return;
    const name = username();
    if (!name) {
      pinStatus.textContent = 'Enter a username (letters, numbers, . or _)';
      user.focus();
      return;
    }

    try {
      const valid = await matchesPin(digits);
      if (current !== attempt) return;
      pin.value = '';
      displayPin('');
      if (valid) {
        void finishSetup(name, true);
        return;
      }
      pin.setAttribute('aria-invalid', 'true');
      pinStatus.textContent = 'Wrong PIN';
    } catch (error) {
      if (current !== attempt) return;
      console.error('PIN verification failed', error);
      pinStatus.textContent = 'The PIN could not be checked. Reload to try again.';
    }
  });
}

void enter();

export {};
