// Source aléatoire du générateur : exclusivement Web Crypto
// (crypto.getRandomValues), jamais Math.random.
//
// Tirage uniforme sans biais modulo : on tire un entier 32 bits et on rejette
// les valeurs situées au-delà du plus grand multiple de `max`, de sorte que
// chaque résultat 0..max-1 a exactement la même probabilité.

const UINT32_RANGE = 0x1_0000_0000; // 2^32

export class GeneratorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeneratorError";
  }
}

function webCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c || typeof c.getRandomValues !== "function") {
    throw new GeneratorError(
      "Générateur indisponible : ce navigateur ne fournit pas l'API Web Crypto.",
    );
  }
  return c;
}

/** `n` octets aléatoires cryptographiques. */
export function randomBytes(n: number): Uint8Array {
  if (!Number.isInteger(n) || n < 0) throw new GeneratorError("Nombre d'octets invalide.");
  const out = new Uint8Array(n);
  // getRandomValues est limité à 65 536 octets par appel.
  for (let i = 0; i < n; i += 65536) {
    webCrypto().getRandomValues(out.subarray(i, Math.min(n, i + 65536)));
  }
  return out;
}

/** Entier uniforme dans [0, max), sans biais modulo. */
export function randomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > UINT32_RANGE) {
    throw new GeneratorError("Borne de tirage invalide.");
  }
  if (max === 1) return 0;
  // Plus grand multiple de max inférieur ou égal à 2^32 : tout tirage au-delà
  // est rejeté (au pire ~50 % de rejets, en pratique quasi nul pour nos tailles).
  const limit = UINT32_RANGE - (UINT32_RANGE % max);
  const buf = new Uint32Array(1);
  const c = webCrypto();
  for (;;) {
    c.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

/** Élément uniforme d'une liste non vide. */
export function pick<T>(items: readonly T[]): T {
  if (items.length === 0) throw new GeneratorError("Ensemble de tirage vide.");
  return items[randomInt(items.length)];
}

/** Mélange de Fisher-Yates (uniforme), en place. */
export function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
