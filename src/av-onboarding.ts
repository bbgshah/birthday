import { isAppleTouchDevice } from "./video-render";
import { createBowPreview } from './bow-preview';

const panel = document.querySelector<HTMLElement>('#av-setup')!;
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => panel.querySelector<T>(selector)!;
const bowUrl = import.meta.env.BASE_URL + 'img/ui/bow.png';
const audioFormats = [
  { k: 'atmos', name: 'Dolby Atmos', detail: '7.1.4 Channel • 128 Objects', codec: 'ec-3' },
  { k: 'dd', name: 'Dolby Digital', detail: '5.1 Channel', codec: 'ac-3' },
];

const DISPLAY_MODES = { sdr: 0, hdr10: 1, dv: 2 } as const;
export type DisplayFormat = keyof typeof DISPLAY_MODES;

function show(id: 'intro' | 'audio-step' | 'display-step') {
  const last = id === 'display-step';
  panel.classList.toggle('reverse', id === 'audio-step' && !$('#back').hidden);
  $('#back').hidden = !last;
  $('#steps').hidden = id === 'intro';
  $('#steps').classList.toggle('last', last);
  $('#step-label').textContent = last ? '2 / 2' : '1 / 2';
  for (const screen of panel.querySelectorAll<HTMLElement>('.scr')) {
    screen.classList.toggle('on', screen.id === id);
    screen.inert = screen.id !== id;
    if (!screen.inert) {
      screen.scrollTop = 0;
      const heading = screen.querySelector('h1')!;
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
  const hdrDisplay = !isAppleTouchDevice(navigator) && navigator.gpu && matchMedia('(dynamic-range: high)').matches;
  let audio = '';
  let display: DisplayFormat | undefined;
  let preview: ReturnType<typeof createBowPreview> | undefined;
  const audioStep = () => {
    preview?.pause();
    show('audio-step');
    brand(audio && audio !== 'stereo' ? audio : undefined);
    nextButton(audio ? displayStep : undefined);
  };
  const displayStep = () => {
    brand();
    show('display-step');
    preview ??= createBowPreview(canvas, image);
    preview.resume();
    nextButton(display ? finish : undefined);
  };
  setupAudio(format => {
    audio = format;
    brand(audio === 'stereo' ? undefined : audio);
    nextButton(displayStep);
  });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    show('intro');
    await new Promise<void>(resolve => window.setTimeout(resolve, 1050));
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
      $('#cap').textContent = standard || hdrDisplay ? '' : 'The game will use SDR on this device.';
      preview?.setMode(DISPLAY_MODES[format]);
      nextButton(finish);
    };
    $('#back').onclick = audioStep;
    $('#cSd').onclick = () => pick('sdr');
    select.onchange = () => pick(select.value === 'dv' ? 'dv' : 'hdr10');
    audioStep();
  });
}
