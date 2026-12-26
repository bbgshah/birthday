import {startupLabels,startupWatch,type StartupStage} from "./startup-progress.ts";
import { fitSignIn } from "./viewport";
import type { DisplayFormat } from './av-onboarding';

const PARTY_KEY = 'birthday-party';
const SAVE_KEY = 'birthday-save1';
// The PIN gates the public site's entry screen.
const PIN_HASH = '184fb349ba346443919db20ea9b26701bbf38fe6dd7ef9673e0d312bc1a1bc0c';

const splash = document.querySelector<HTMLElement>('#cur')!;
const loadingBow = splash.querySelector<HTMLElement>('.bw')!;
const gate = document.querySelector<HTMLElement>('#party-gate')!;
const pin = gate.querySelector<HTMLInputElement>('#party-pin')!;
const slots = gate.querySelectorAll<HTMLElement>('.pin-slot');
const pinStatus = gate.querySelector<HTMLElement>('#pin-status')!;
const user = gate.querySelector<HTMLInputElement>('#party-user')!;
const username = () => {
  const value = user.value.trim().replace(/^@/, '').toLowerCase();
  return /^[a-z0-9_.]{1,15}$/.test(value) ? `@${value}` : '';
};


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
  const defaults = { v: 1, avConfigured: false, st: { a: { k: 'stereo' }, d: { k: 'sdr' as DisplayFormat } }, room: null };
  try {
    const save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    if (save?.v === 1) {
      const oldDisplay = save.st?.d?.k;
      const display: DisplayFormat = oldDisplay === 'dv' || oldDisplay === 'hdr10' ? oldDisplay
        : oldDisplay === 'hdr' || (oldDisplay !== 'hlg' && save.mode > 0) ? 'hdr10' : 'sdr';
      const format = save.st?.a?.k;
      const audio = format === 'ddp' ? 'atmos' : format && format !== 'pcm' ? format : 'stereo';
      const avConfigured = save.avConfigured === true || Boolean(
        (save.st?.a && save.st?.d && (save.st.a.n || save.st.d.n)) || (format && format !== 'stereo') || display !== 'sdr'
      );
      return { ...defaults, avConfigured, st: { a: { k: audio }, d: { k: display } }, room: save.room };
    }
  } catch { /* storage may be unavailable */ }
  return defaults;
}

function showSplash() {
  splash.classList.remove('open');
  splash.hidden = false;
}

async function bounded<T>(task: Promise<T>, ms: number) {
  let timer = 0;
  try {
    return await Promise.race([task, new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error("Startup timed out")), ms);
    })]);
  } finally { clearTimeout(timer); }
}

// Loading a large native scene is not a single network operation. Give
// each genuinely new stage a bounded progress deadline, but prevent a
// timed-out renderer or import from resurrecting the failed startup.
async function progressiveStartup<T>(task:(signal:AbortSignal,report:(stage:StartupStage)=>void)=>Promise<T>){
  const start=performance.now(),watch=startupWatch(start),controller=new AbortController();
  const status=document.createElement("div");status.className="startup-status";
  status.setAttribute("role","status");status.hidden=true;splash.append(status);
  const report=(stage:StartupStage)=>{watch.report(stage,performance.now());status.textContent=startupLabels[watch.stage];};
  let timer=0;
  try {
    return await Promise.race([Promise.resolve().then(()=>task(controller.signal,report)),new Promise<never>((_,reject)=>{
      timer=window.setInterval(()=>{
        const now=performance.now();
        if(now-start>=8000){status.hidden=false;status.textContent=startupLabels[watch.stage];}
        if(watch.expired(now)){controller.abort();reject(new Error("Startup stalled while "+startupLabels[watch.stage].toLowerCase()));}
      },500);
    })]);
  }catch(error){controller.abort();throw error;}
  finally{clearInterval(timer);status.remove();}
}

async function hideSplash() {
  if (splash.hidden) return;
  splash.classList.add('open');
  await bounded(Promise.allSettled(splash.getAnimations({ subtree: true })
    .map(animation => animation.finished)), 900).catch(() => {});
  splash.hidden = true;
}

function carryDisplayBow(bow: HTMLElement) {
  const from = bow.getBoundingClientRect();
  loadingBow.replaceChildren(bow);
  splash.classList.add('preview');
  showSplash();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();

  const to = bow.getBoundingClientRect();
  const x = from.left + from.width / 2 - to.left - to.width / 2;
  const y = from.top + from.height / 2 - to.top - to.height / 2;
  return bow.animate([
    { transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` },
    { transform: 'none' },
  ], { duration: 760, easing: 'cubic-bezier(.65,0,.35,1)' }).finished.then(() => undefined, () => undefined);
}

async function finishSetup(name: string) {
  gate.inert = true;
  if (!gate.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await gate.animate([{opacity:1}, {opacity:0, transform:'translateY(-8px)'}], {
      duration: 190, easing: 'ease-out',
    }).finished.catch(() => {});
  }
  gate.remove();
  try {
    localStorage.setItem(PARTY_KEY, JSON.stringify({ verified: true, name }));
  } catch { /* storage may be unavailable */ }

  const save = loadGameSave();
  try {
    let loading = Promise.resolve();
    if (save.avConfigured) {
      showSplash();
    } else {
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        showSplash();
        await new Promise<void>(resolve => window.setTimeout(resolve, 1600));
        await hideSplash();
      } else splash.hidden = true;
      const { chooseFormats } = await import('./av-onboarding');
      const selected = await chooseFormats(carryDisplayBow);
      save.st = selected.st;
      loading = selected.loading;
    }

    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, avConfigured: true }));
    } catch { /* storage may be unavailable */ }

    // Paint the loading bow before importing and building the mansion.
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    await progressiveStartup(async (signal,report) => {
      const [{ startGame }] = await Promise.all([import('./main'), loading]);
      signal.throwIfAborted();
      await startGame(name, { st: save.st, resume: save.room, signal, progress:report });
    });
  } catch (error) {
    document.querySelector<HTMLElement>('#av-setup')!.hidden = true;
    console.error('Game startup failed', error);
    document.querySelector<HTMLElement>('#wake')!.style.display = 'block';
    const hint = document.querySelector<HTMLElement>('#hint')!;
    document.querySelector<HTMLElement>('#black')!.style.opacity = '0';
    hint.textContent = 'The room could not start. ';
    const retry = document.createElement('button');
    retry.textContent = 'Retry';
    retry.style.cssText = 'pointer-events:auto;padding:12px 24px;border-radius:24px;border:0';
    retry.onclick = () => location.reload();
    hint.append(retry);
    hint.style.opacity = '1';
  } finally {
    await hideSplash();
    document.querySelector('#av-setup')?.remove();
    splash.remove();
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
  const releaseGate = fitSignIn(gate);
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
        releaseGate();
        pin.blur();
        void finishSetup(name);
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
