import { describe, expect, it } from "vitest";
import { shuffle } from "@/lib/shuffle";

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe("shuffle", () => {
  it("nao altera o array original e preserva todos os elementos", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const snapshot = [...input];
    const rng = createSeededRng(42);
    const out = shuffle(input, rng);

    expect(input).toEqual(snapshot);
    expect(out).not.toBe(input);
    expect(out.sort((a, b) => a - b)).toEqual(snapshot);
  });

  it("eh deterministico quando recebe uma RNG com seed", () => {
    const input = ["a", "b", "c", "d", "e"];
    const first = shuffle(input, createSeededRng(123));
    const second = shuffle(input, createSeededRng(123));

    expect(first).toEqual(second);
  });

  it("produz distribuicao razoavelmente uniforme com Fisher-Yates", () => {
    const rng = createSeededRng(999);
    const counts = [0, 0, 0];
    const runs = 3000;
    for (let i = 0; i < runs; i++) {
      const shuffled = shuffle([0, 1, 2], rng);
      counts[shuffled[0]] += 1;
    }

    for (const c of counts) {
      expect(c).toBeGreaterThan(runs * 0.28);
      expect(c).toBeLessThan(runs * 0.39);
    }
  });

  it("lida com array vazio e com um elemento", () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle(["x"])).toEqual(["x"]);
  });
});
