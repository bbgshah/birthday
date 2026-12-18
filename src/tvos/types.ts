// Shared TV OS types and helpers. Imported by src/tvos.ts and src/tvos/apps/*.
export type MediaItem = {
  id: string;
  title: string;
  by: string;
  d?: number;
  s?: boolean;
  art?: string;
};
export type RadioStation = {
  name: string;
  url_resolved: string;
  country?: string;
  tags?: string;
};
export type City = {
  latitude: number;
  longitude: number;
  name: string;
  country?: string;
};
export type Forecast = {
  current: {
    temperature_2m: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
};
export type Article = {
  title: string;
  extract: string;
  originalimage?: { source: string };
  content_urls: { desktop: { page: string } };
};
export type NasaImage = {
  media_type: string;
  url: string;
  title: string;
  explanation: string;
};
export type NewsItem = {
  id: number;
  title: string;
  url?: string;
  score: number;
  by: string;
  descendants?: number;
};

export function webUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error("Unsupported URL");
  return url.href;
}

export type TVApp = {
  n: string;
  bg: string;
  ic: string;
  run(body: HTMLElement): void | (() => void);
  key?(direction: number): void;
};
export type SharedApp = Pick<TVApp, "run">;
export type YouTubePlayer = {
  loadVideoById(id: string): void;
  getPlayerState(): number;
  pauseVideo(): void;
  playVideo(): void;
  setVolume(volume: number): void;
};
export type YouTubeAPI = {
  Player: new (
    mount: HTMLElement,
    options: {
      width: number;
      height: number;
      playerVars: { playsinline: number; controls: number; origin: string };
      events: {
        onReady(event: { target: YouTubePlayer }): void;
        onStateChange(event: { data: number }): void;
        onError(): void;
      };
    },
  ) => YouTubePlayer;
};
export type TVWindow = Window &
  typeof globalThis & { YT?: YouTubeAPI; onYouTubeIframeAPIReady?: () => void };
export type TVOptions = { powerOn(): void; scene?: import("three").Object3D };

export type Ctx = {
  doc: Document;
  win: TVWindow;
  $: (selector: string) => HTMLElement | null;
  get: <T extends HTMLElement = HTMLElement>(selector: string) => T;
  getFrom: <T extends HTMLElement = HTMLElement>(root: HTMLElement, selector: string) => T;
  esc: (value: unknown) => string;
  on: (root: HTMLElement, selector: string, action: (target: HTMLElement) => void) => void;
  bindSearch: (root: HTMLElement, search: (query: string) => void) => void;
  jget: <T>(url: string) => Promise<T>;
};
