// The public movie library for Birthday Mansion. Edit this ID to swap folders.
export const MOVIE_FOLDER_ID = "1ICwQWw3MMg2Nnjq5SVAdLcZ8PVUX6340";
const files = "https://www.googleapis.com/drive/v3/files";
const validId = /^[A-Za-z0-9_-]{1,160}$/;
const formats = new Set(["video/mp4","video/x-m4v","video/webm","video/quicktime"]);

export type DriveMovie = { id: string; title: string; kind?: "audio" };

export function isDriveMovie(value: unknown): value is DriveMovie {
  const movie = value as Partial<DriveMovie> | null;
  return !!movie && typeof movie.id === "string" && validId.test(movie.id)
    && (movie.kind === undefined || movie.kind === "audio") && typeof movie.title === "string" && movie.title.length > 0 && movie.title.length <= 512;
}

export function mediaURL(movie: unknown, browserKey: string) {
  if (!browserKey || !isDriveMovie(movie)) return "";
  const url = new URL(files + "/" + movie.id);
  url.search = new URLSearchParams({alt:"media",key:browserKey}).toString();
  return url.href;
}

export async function listMovies(browserKey: string, page?: string, request: typeof fetch = fetch) {
  const url = new URL(files);
  url.search = new URLSearchParams({
    key: browserKey,
    q: `'${MOVIE_FOLDER_ID}' in parents and trashed = false and (mimeType contains 'video/' or mimeType contains 'audio/')`,
    fields: "nextPageToken,files(id,name,mimeType,capabilities(canDownload))",
    orderBy: "name_natural",
    pageSize: "100",
  }).toString();
  if (page) url.searchParams.set("pageToken",page);
  const res = await request(url, {mode:"cors",referrerPolicy:"strict-origin-when-cross-origin",signal:AbortSignal.timeout(15000)});
  if (res.status === 403 || res.status === 404) {
    throw Error("Server refused the folder request. Check the browser key restrictions and set the folder to Anyone with the link → Viewer.");
  }
  if (res.status === 429) throw Error("Server rate limited the library request. Try again later.");
  if (!res.ok) throw Error("Could not load media from Server. Try again.");
  const body = await res.json() as {
    nextPageToken?: string;
    files?: {id:string;name:string;mimeType:string;capabilities?:{canDownload?:boolean}}[];
  };
  const movies = (body.files ?? []).filter(file =>
    (formats.has(file.mimeType) || file.mimeType.startsWith("audio/")) && file.capabilities?.canDownload !== false)
    .map(file=>({id:file.id,title:file.name,...(file.mimeType.startsWith("audio/") && {kind:"audio" as const})})).filter(isDriveMovie);
  return {movies, next:body.nextPageToken};
}
