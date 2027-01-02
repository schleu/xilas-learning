import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  PlayCircle,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { NormalizedStudyVideo } from "@/features/estudo/studyVideos";

interface StudyVideosTabProps {
  assuntoId: string;
  videos: NormalizedStudyVideo[];
}

export function StudyVideosTab({ assuntoId, videos }: StudyVideosTabProps) {
  const [openKeys, setOpenKeys] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setOpenKeys(new Set());
  }, [assuntoId]);

  const toggleVideo = (key: string) => {
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-12 text-center">
        <Video className="mb-3 h-9 w-9 text-muted-foreground/70" />
        <h3 className="font-semibold">
          Nenhum vídeo cadastrado para este assunto ainda
        </h3>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Os vídeos do YouTube recomendados aparecerão aqui quando publicados no
          catálogo geral.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {videos.map((video, idx) => {
        const key = `${video.youtube_id}-${idx}`;
        const isOpen = openKeys.has(key);

        return (
          <div
            key={key}
            className="overflow-hidden rounded-lg border bg-card transition-colors"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleVideo(key)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/40"
            >
              <div className="flex min-w-0 items-center gap-3">
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <PlayCircle className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-sm font-medium">{video.titulo}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {video.canal}
                  </p>
                </div>
              </div>

              {video.duracao && (
                <Badge
                  variant="secondary"
                  className="shrink-0 gap-1 font-mono text-[11px] font-normal"
                >
                  <Clock className="h-3 w-3" />
                  {video.duracao}
                </Badge>
              )}
            </button>

            {isOpen && (
              <div className="space-y-3 border-t bg-muted/15 p-4">
                <div className="aspect-video w-full overflow-hidden rounded-lg border bg-black">
                  <iframe
                    src={video.embedUrl}
                    title={video.titulo}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    loading="lazy"
                    className="h-full w-full"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {video.observacao ? (
                    <p className="text-xs text-muted-foreground">
                      {video.observacao}
                    </p>
                  ) : (
                    <span />
                  )}
                  <Button variant="outline" size="sm" asChild>
                    <a href={video.watchUrl} target="_blank" rel="noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Abrir no YouTube
                    </a>
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
