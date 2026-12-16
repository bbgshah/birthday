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

function show(id: string) {
  for (const screen of panel.querySelectorAll<HTMLElement>('.scr')) {
    screen.classList.toggle('on', screen.id === id);
    screen.inert = screen.id !== id;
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

function setupAudio(continueWith: (format: string) => void) {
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
    brand(format === 'stereo' ? undefined : format);
    nextButton(() => continueWith(format));
  };
  stereo.onclick = () => {
    select.value = '';
    $('#dsub').textContent = 'Click to select format.';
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

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

export async function chooseFormats(showLoading: (bow: HTMLElement) => Promise<void>) {
  panel.hidden = false;
  show('s1');
  const welcomeBow = $<HTMLImageElement>('#peek');
  welcomeBow.src = bowUrl;
  await Promise.all([wait(3800), welcomeBow.decode().catch(() => {})]);
  show('s2');
  await wait(2300);
  $('#peekw').classList.add('leaving');
  await wait(700);

  const audio = await new Promise<string>(resolve => {
    setupAudio(resolve);
    show('s3');
  });
  nextButton();
  brand();
  show('s4');

  const canvas = $<HTMLCanvasElement>('#cv');
  const image = $<HTMLImageElement>('#fb');
  image.src = bowUrl;
  const preview = createBowPreview(canvas, image);
  const sdr = $<HTMLButtonElement>('#cSd');
  const hdr = $('#cHd');
  const select = $<HTMLSelectElement>('#selH');
  const description = $('#hsub');
  const logo = $<HTMLImageElement>('#hdr-logo');
  const hdrDisplay = navigator.gpu && matchMedia('(dynamic-range: high)').matches;
  const choose = (format: DisplayFormat) => {
    sdr.classList.toggle('sel', format === 'sdr');
    sdr.setAttribute('aria-pressed', String(format === 'sdr'));
    hdr.classList.toggle('sel', format !== 'sdr');
    preview.setMode(DISPLAY_MODES[format]);
    $('#cap').textContent = format === 'sdr' || hdrDisplay ? '' : 'The game will use SDR on this device.';
  };

  return new Promise<{
    st: { a: { k: string }; d: { k: DisplayFormat } };
    loading: Promise<void>;
    dispose: () => void;
  }>(resolve => {
    const pick = (format: DisplayFormat) => {
      choose(format);
      nextButton(() => {
        nextButton();
        const loading = showLoading(preview.element());
        panel.hidden = true;
        resolve({ st: { a: { k: audio }, d: { k: format } }, loading, dispose: preview.dispose });
      });
    };
    sdr.onclick = () => {
      select.value = '';
      description.textContent = 'Select HDR format';
      logo.hidden = true;
      pick('sdr');
    };
    select.onchange = () => {
      const format = select.value === 'dv' ? 'dv' : 'hdr10';
      description.textContent = select.selectedOptions[0].text;
      logo.src = import.meta.env.BASE_URL + `img/ui/${format === 'dv' ? 'dvision' : 'hdr10'}.png`;
      logo.hidden = false;
      pick(format);
    };
  });
}
