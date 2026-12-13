const PARTY_KEY = 'birthday-party';
const SAVE_KEY = 'birthday-save1';
// The PIN gates the public site's entry screen.
const PIN_HASH = '184fb349ba346443919db20ea9b26701bbf38fe6dd7ef9673e0d312bc1a1bc0c';

const splash = document.querySelector<HTMLElement>('#cur')!;
const gate = document.querySelector<HTMLElement>('#party-gate')!;
const avSetup = document.querySelector<HTMLElement>('#av-setup')!;
const pin = gate.querySelector<HTMLInputElement>('#party-pin')!;
const slots = gate.querySelectorAll<HTMLElement>('.pin-slot');
const pinStatus = gate.querySelector<HTMLElement>('#pin-status')!;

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
    const name = typeof saved?.name === 'string' ? saved.name.trim().slice(0, 12) : '';
    if (name && (saved.verified === true || await matchesPin(saved.pin))) return name;
  } catch { /* storage may be unavailable */ }
  return '';
}

function loadGameSave() {
  const defaults = { v: 1, avConfigured: false, mode: 0, st: { a: { k: 'stereo' }, d: { k: 'sdr' } }, room: null };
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
      return { ...defaults, avConfigured, mode, st: { a: audio, d: display ?? defaults.st.d }, room: save.room };
    }
  } catch { /* storage may be unavailable */ }
  return defaults;
}

function selectFormat(form: HTMLFormElement, name: string) {
  form.hidden = false;
  form.querySelector('h1')!.focus();
  return new Promise<string>(resolve => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      const format = new FormData(form).get(name);
      if (typeof format !== 'string') return;
      form.hidden = true;
      resolve(format);
    }, { once: true });
  });
}

async function finishSetup(name: string) {
  gate.hidden = true;
  try {
    localStorage.setItem(PARTY_KEY, JSON.stringify({ verified: true, name }));
  } catch { /* storage may be unavailable */ }

  const save = loadGameSave();
  if (!save.avConfigured) {
    splash.hidden = true;
    avSetup.hidden = false;
    const [audioForm, displayForm] = avSetup.querySelectorAll('form');
    const audio = document.createElement('audio');
    const video = document.createElement('video');
    const supports = (element: HTMLMediaElement, format: string) =>
      Boolean(element.canPlayType(format) || window.MediaSource?.isTypeSupported(format));
    const showFormat = (format: string, supported: boolean) => {
      avSetup.querySelector<HTMLInputElement>(`[value="${format}"]`)!.closest('label')!.hidden = !supported;
    };
    showFormat('atmos', supports(audio, 'audio/mp4; codecs="ec-3"'));
    showFormat('dd', supports(audio, 'audio/mp4; codecs="ac-3"'));
    showFormat('dv', supports(video, 'video/mp4; codecs="dvh1.05.06"') || supports(video, 'video/mp4; codecs="dvhe.05.06"'));

    const audioFormat = await selectFormat(audioForm, 'audio');
    const displayFormat = await selectFormat(displayForm, 'display');
    save.st = { a: { k: audioFormat }, d: { k: displayFormat } };
    save.mode = displayFormat === 'dv' ? 2 : displayFormat === 'hdr10' ? 1 : 0;
    avSetup.hidden = true;
  }

  splash.hidden = false;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, avConfigured: true }));
  } catch { /* storage may be unavailable */ }

  // Give the bow a frame before importing and building the mansion.
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  try {
    const { startGame } = await import('./main');
    await startGame(name, { mode: save.mode, st: save.st, resume: save.room });
  } catch (error) {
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
  pin.addEventListener('input', async () => {
    const current = ++attempt;
    const digits = pin.value.replace(/[^0-9]/g, '').slice(0, slots.length);
    pin.value = digits;
    displayPin(digits);
    pin.removeAttribute('aria-invalid');
    pinStatus.textContent = '';
    if (digits.length < slots.length) return;

    try {
      const valid = await matchesPin(digits);
      if (current !== attempt) return;
      pin.value = '';
      displayPin('');
      if (valid) {
        const number = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
        void finishSetup(`Guest ${String(number).padStart(6, '0')}`);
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
