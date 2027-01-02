import type { StudyVideo } from "@/types/database";

export interface NormalizedStudyVideo extends StudyVideo {
  youtube_id: string;
  embedUrl: string;
  watchUrl: string;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

export function extractYouTubeVideoId(rawUrlOrId: string): string | null {
  const trimmed = rawUrlOrId.trim();
  if (!trimmed) return null;
  if (YOUTUBE_ID_RE.test(trimmed)) return trimmed;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return null;

  if (host === "youtu.be") {
    const seg = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
    return YOUTUBE_ID_RE.test(seg) ? seg : null;
  }

  const vParam = parsed.searchParams.get("v");
  if (vParam && YOUTUBE_ID_RE.test(vParam)) return vParam;

  const parts = parsed.pathname.split("/").filter(Boolean);
  if (
    parts.length >= 2 &&
    (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live")
  ) {
    const candidate = parts[1] ?? "";
    return YOUTUBE_ID_RE.test(candidate) ? candidate : null;
  }

  return null;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

function readStringField(
  obj: Record<string, unknown>,
  keys: string[],
): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return "";
}

export function normalizeStudyVideos(raw: unknown): NormalizedStudyVideo[] {
  if (!Array.isArray(raw)) return [];
  const result: NormalizedStudyVideo[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;

    const rawId = readStringField(obj, ["youtube_id", "video_id"]);
    const rawUrl = readStringField(obj, ["url", "youtube_url"]);
    const youtubeId =
      extractYouTubeVideoId(rawId) ?? extractYouTubeVideoId(rawUrl);
    if (!youtubeId) continue;

    const titulo =
      readStringField(obj, ["titulo", "title"]) || "Vídeo explicativo";
    const canal = readStringField(obj, ["canal", "channel"]) || "YouTube";
    const duracao = readStringField(obj, ["duracao", "tempo", "duration"]);
    const observacao = readStringField(obj, ["observacao"]);

    result.push({
      titulo,
      canal,
      duracao,
      url: rawUrl || buildYouTubeWatchUrl(youtubeId),
      youtube_id: youtubeId,
      embedUrl: buildYouTubeEmbedUrl(youtubeId),
      watchUrl: buildYouTubeWatchUrl(youtubeId),
      observacao: observacao || undefined,
    });
  }

  return result;
}
