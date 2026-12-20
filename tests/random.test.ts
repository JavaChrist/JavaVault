// Source aléatoire : Web Crypto uniquement, tirage uniforme sans biais modulo.
import { afterEach, describe, expect, it, vi } from "vitest";
import { GeneratorError, randomBytes, randomInt, shuffle } from "@/generator/random";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Khi-deux d'un histogramme face à une loi uniforme. */
function chiSquare(counts: number[], total: number): number {
  const expected = total / counts.length;
  return counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
}

describe("randomInt", () => {
  it("reste dans [0, max)", () => {
    for (const max of [1, 2, 7, 10, 62, 87, 4096]) {
      for (let i = 0; i < 2000; i++) {
        const n = randomInt(max);
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThan(max);
      }
    }
  });

  it("est uniforme (khi-deux, 87 valeurs, 261 000 tirages)", () => {
    const max = 87;
    const total = max * 3000;
    const counts = new Array(max).fill(0);
    for (let i = 0; i < total; i++) counts[randomInt(max)]++;
    // ddl = 86 ; seuil p = 0,0001 ≈ 142. Un biais réel dépasserait largement.
    expect(chiSquare(counts, total)).toBeLessThan(142);
  });

  it("n'a pas de biais modulo sur une borne défavorable (3·2^30)", () => {
    // Avec un simple `x % max`, les valeurs < 2^30 sortiraient 1 fois sur 2
    // au lieu de 1 fois sur 3.
    const max = 3 * 2 ** 30;
    const total = 30_000;
    let low = 0;
    for (let i = 0; i < total; i++) if (randomInt(max) < 2 ** 30) low++;
    expect(Math.abs(low / total - 1 / 3)).toBeLessThan(0.02);
  });

  it("rejette les tirages au-delà du plus grand multiple de la borne", () => {
    const values = [0xffffffff, 0xfffffffa, 1234567895];
    const spy = vi
      .spyOn(globalThis.crypto, "getRandomValues")
      .mockImplementation(<T extends ArrayBufferView | null>(arr: T): T => {
        (arr as unknown as Uint32Array)[0] = values.shift()!;
        return arr;
      });
    // limite pour 10 = 2^32 - 6 = 0xfffffffa : les deux premiers sont rejetés.
    expect(randomInt(10)).toBe(5);
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it("refuse une borne invalide", () => {
    for (const bad of [0, -1, 1.5, NaN, 2 ** 32 + 1]) {
      expect(() => randomInt(bad)).toThrow(GeneratorError);
    }
  });

  it("échoue proprement sans Web Crypto (pas de repli non sécurisé)", () => {
    vi.stubGlobal("crypto", undefined);
    expect(() => randomInt(10)).toThrow(/Web Crypto/);
    expect(() => randomBytes(8)).toThrow(/Web Crypto/);
  });
});

describe("randomBytes / shuffle", () => {
  it("produit le nombre d'octets demandé, y compris au-delà de 64 Kio", () => {
    expect(randomBytes(0).length).toBe(0);
    expect(randomBytes(32).length).toBe(32);
    expect(randomBytes(70_000).length).toBe(70_000);
  });

  it("le mélange est une permutation", () => {
    const items = Array.from({ length: 50 }, (_, i) => i);
    const out = shuffle([...items]);
    expect([...out].sort((a, b) => a - b)).toEqual(items);
  });
});
