import { describe, expect, it } from "vitest";
import {
  annotateMarkdownWithReferences,
  parseCitationToken,
  toSuperscript,
} from "@/lib/studyCitations";
import {
  buildYouTubeEmbedUrl,
  extractYouTubeVideoId,
  normalizeStudyVideos,
} from "@/features/estudo/studyVideos";
import type { StudyReference } from "@/types/database";

describe("studyVideos helpers", () => {
  it("extracts valid 11-char YouTube IDs from supported URLs and bare IDs", () => {
    expect(extractYouTubeVideoId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(
      extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=42")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(
      extractYouTubeVideoId("https://www.youtube.com/embed/dQw4w9WgXcQ"),
    ).toBe("dQw4w9WgXcQ");
    expect(
      extractYouTubeVideoId("https://m.youtube.com/shorts/dQw4w9WgXcQ"),
    ).toBe("dQw4w9WgXcQ");
  });

  it("rejects unsafe or non-YouTube URLs and invalid IDs", () => {
    expect(extractYouTubeVideoId("javascript:alert(1)")).toBeNull();
    expect(extractYouTubeVideoId("https://vimeo.com/123456789")).toBeNull();
    expect(extractYouTubeVideoId("https://youtube.com/watch?v=short")).toBeNull();
    expect(extractYouTubeVideoId("")).toBeNull();
  });

  it("normalizes video entries and uses youtube-nocookie embed URLs", () => {
    const videos = normalizeStudyVideos([
      {
        titulo: "  Sistema Financeiro Nacional  ",
        canal: " Professor X ",
        duracao: "18:45",
        url: "https://youtu.be/dQw4w9WgXcQ",
        observacao: "Aula introdutória",
      },
      {
        title: "Fallback aliases",
        channel: "Canal Y",
        tempo: "10:00",
        youtube_id: "abcdefghijk",
      },
      {
        titulo: "Inválido",
        url: "https://evil.example/video",
      },
      null,
    ]);

    expect(videos).toHaveLength(2);
    expect(videos[0]).toMatchObject({
      titulo: "Sistema Financeiro Nacional",
      canal: "Professor X",
      duracao: "18:45",
      youtube_id: "dQw4w9WgXcQ",
      embedUrl: buildYouTubeEmbedUrl("dQw4w9WgXcQ"),
      watchUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      observacao: "Aula introdutória",
    });
    expect(videos[0]?.embedUrl).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
    );
    expect(videos[1]).toMatchObject({
      titulo: "Fallback aliases",
      canal: "Canal Y",
      duracao: "10:00",
      youtube_id: "abcdefghijk",
    });
  });
});

describe("studyCitations helpers", () => {
  it("converts numbers to superscript and parses citation tokens", () => {
    expect(toSuperscript(1)).toBe("¹");
    expect(toSuperscript(12)).toBe("¹²");
    expect(parseCitationToken("[1]")).toBe(1);
    expect(parseCitationToken("[^3]")).toBe(3);
    expect(parseCitationToken("²")).toBe(2);
    expect(parseCitationToken("¹⁴")).toBe(14);
    expect(parseCitationToken("abc")).toBeNull();
  });

  const refs: StudyReference[] = [
    {
      titulo: "Lei Complementar nº 179/2021 (Autonomia do Banco Central)",
      tipo: "lei",
      autor_ou_orgao: "Presidência da República",
    },
    {
      titulo: "Composição e Segmentos do SFN",
      tipo: "site",
      autor_ou_orgao: "Banco Central do Brasil",
    },
  ];

  it("leaves markdown unchanged when explicit citations are already present", () => {
    const md = "Era uma vez no sistema financeiro [1]. Outro trecho [^2].";
    expect(annotateMarkdownWithReferences(md, refs)).toBe(md);
    const mdSup = "Era uma vez¹.";
    expect(annotateMarkdownWithReferences(mdSup, refs)).toBe(mdSup);
  });

  it("annotates law numbers and matching headings when no explicit citations exist", () => {
    const md = [
      "## Estrutura do SFN e Composição",
      "A autonomia foi definida pela **LC 179/2021**.",
    ].join("\n");

    const annotated = annotateMarkdownWithReferences(md, refs);
    expect(annotated).toContain("**LC 179/2021** [1]");
    expect(annotated).toContain("## Estrutura do SFN e Composição [2]");
  });
});
