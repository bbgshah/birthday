import { isAppleTouchDevice } from "./video-render";
import { createBowPreview } from './bow-preview';
import { hdrEligibility, hdrStatusText, type HdrStatus } from "./hdr-capabilities.ts";

const panel = document.querySelector<HTMLElement>('#av-setup')!;
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => panel.querySelector<T>(selector)!;
const bowUrl = import.meta.env.BASE_URL + 'img/ui/bow.png';
const audioFormats = [
  { k: 'atmos', name: 'Dolby Atmos', detail: '7.1.4 Channel • 128 Objects', codec: 'ec-3' },
  { k: 'dd', name: 'Dolby Digital', detail: '5.1 Channel', codec: 'ac-3' },
];

const DISPLAY_MODES = { sdr: 0, hdr10: 1, dv: 2 } as const;
export type DisplayFormat = keyof typeof DISPLAY_MODES;

function show(id: 's1' | 's2' | 's3' | 's4') {
  const last = id === 's4';
  $('#back').hidden = !last;
  for (const screen of panel.querySelectorAll<HTMLElement>('.scr')) {
    screen.classList.toggle('on', screen.id === id);
    screen.inert = screen.id !== id;
    if (!screen.inert) {
      screen.scrollTop = 0;
      const heading = screen.querySelector('h1');
      if (!heading) continue;
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
  }
}

function nextButton(action?: () => void) {
  const button = $<HTMLButtonElement>('#next');
  button.classList.toggle('show', !!action);
  button.disabled = !action;
  button.onclick = action ?? null;
}

function brand(logo?: string) {
  if (logo) $<HTMLImageElement>('#blogo').src = import.meta.env.BASE_URL + `img/ui/${logo}.png`;
  $('#brand').classList.toggle('show', !!logo);
}

function setupAudio(onSelection: (format: string) => void) {
  const audio = document.createElement('audio');
  const formats = audioFormats.filter(({ codec }) => {
    const mime = `audio/mp4; codecs="${codec}"`;
    return audio.canPlayType(mime) || window.MediaSource?.isTypeSupported(mime);
  });
  const stereo = $<HTMLButtonElement>('#cSt');
  const dolby = $('#cDo');
  const select = $<HTMLSelectElement>('#selA');
  const choose = (format: string) => {
    stereo.classList.toggle('sel', format === 'stereo');
    stereo.setAttribute('aria-pressed', String(format === 'stereo'));
    dolby.classList.toggle('sel', format !== 'stereo');
    $('#cDo .pill').classList.toggle('gone', format === formats[0]?.k);
    onSelection(format);
  };
  stereo.onclick = () => {
    select.value = '';
    $('#dsub').textContent = 'Select audio format';
    choose('stereo');
  };
  if (formats.length) {
    $<HTMLImageElement>('#dlogo').src = import.meta.env.BASE_URL + 'img/ui/dolby.png';
    dolby.classList.remove('hid');
    select.add(new Option('Select format', '', true, true));
    select.options[0].disabled = true;
    select.options[0].hidden = true;
    formats.forEach(({ name, k }, i) => select.add(new Option(i === 0 ? `${name} (Recommended)` : name, k)));
    select.onchange = () => {
      const selected = formats.find(({ k }) => k === select.value);
      if (!selected) return;
      $('#dsub').textContent = `${selected.name} • ${selected.detail}`;
      choose(selected.k);
    };
  }
}

export async function chooseFormats(showLoading: (bow: HTMLElement) => Promise<void>) {
  panel.hidden = false;
  $('#peek').setAttribute('src', bowUrl);
  const canvas = $<HTMLCanvasElement>('#cv');
  const image = $<HTMLImageElement>('#fb');
  image.src = bowUrl;
  const select = $<HTMLSelectElement>('#selH');
  const logo = $<HTMLImageElement>('#hdr-logo');
  const range=matchMedia("(dynamic-range: high)");
  const initialStatus=()=>hdrEligibility({highDynamicRange:range.matches,hasWebGPU:!!navigator.gpu,appleProtected:isAppleTouchDevice(navigator)});
  let hdrStatus: HdrStatus=initialStatus();
  let displayActive=false;
  const cap=$("#cap");
  const showHdrStatus=(next: HdrStatus)=>{
    hdrStatus=next;
    cap.dataset.hdrStatus=next;
    cap.textContent=hdrStatusText(next);
  };
  select.setAttribute("aria-describedby","cap");
  showHdrStatus(hdrStatus);
  let audio = '';
  let display: DisplayFormat | undefined;
  let preview: ReturnType<typeof createBowPreview> | undefined;
  const audioStep = () => {
    displayActive=false;
    preview?.pause();
    show('s3');
    brand(audio && audio !== 'stereo' ? audio : undefined);
    nextButton(audio ? displayStep : undefined);
  };
  const openPreview=()=>{
    preview ??= createBowPreview(canvas,image,showHdrStatus);
    if(display)preview.setMode(DISPLAY_MODES[display]);
    preview.resume();
  };
  const displayStep = () => {
    displayActive=true;
    brand();
    show('s4');
    openPreview();
    nextButton(display ? finish : undefined);
  };
  const rangeChanged=()=>{
    preview?.dispose();
    preview=undefined;
    showHdrStatus(initialStatus());
    if(displayActive)openPreview();
  };
  range.addEventListener("change",rangeChanged);
  setupAudio(format => {
    audio = format;
    brand(audio === 'stereo' ? undefined : audio);
    nextButton(displayStep);
  });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));
    show('s1');
    await wait(3800);
    show('s2');
    await wait(2300);
    $('#peekw').classList.add('leaving');
    await wait(700);
  }

  let finish: () => void;
  return new Promise<{
    st: { a: { k: string }; d: { k: DisplayFormat } };
    loading: Promise<void>;
  }>(resolve => {
    finish = () => {
      if (!display || !preview) return;
      nextButton();
      const bow = preview.element();
      preview.dispose();
      range.removeEventListener("change",rangeChanged);
      const loading = showLoading(bow);
      panel.hidden = true;
      resolve({ st: { a: { k: audio }, d: { k: display } }, loading });
    };
    const pick = (format: DisplayFormat) => {
      display = format;
      const standard = format === 'sdr';
      $('#cSd').classList.toggle('sel', standard);
      $('#cSd').setAttribute('aria-pressed', String(standard));
      $('#cHd').classList.toggle('sel', !standard);
      select.value = standard ? '' : format;
      $('#hsub').textContent = select.selectedOptions[0].text;
      logo.hidden = standard;
      if (!standard) logo.src = import.meta.env.BASE_URL + `img/ui/${format === 'dv' ? 'dvision' : 'hdr10'}.png`;
      showHdrStatus(hdrStatus);
      preview?.setMode(DISPLAY_MODES[format]);
      nextButton(finish);
    };
    $('#back').onclick = audioStep;
    $('#cSd').onclick = () => pick('sdr');
    select.onchange = () => pick(select.value === 'dv' ? 'dv' : 'hdr10');
    audioStep();
  });
}
