// Générateur de mots de passe et de secrets : fonctions pures, 100 % locales.
//
// - Aléa : uniquement random.ts (Web Crypto), jamais Math.random.
// - Aucun appel réseau, aucun historique, aucune journalisation : les valeurs
//   produites ne vivent qu'en mémoire, chez l'appelant.
// - Les configurations impossibles lèvent une GeneratorError au message
//   lisible, affiché tel quel dans l'interface.

import { bytesToBase64 } from "@/crypto/base64";
import { GeneratorError, pick, randomBytes, randomInt } from "./random";
import { WORDLIST_FR } from "./wordlist-fr";

export { GeneratorError } from "./random";

// --- Jeux de caractères ------------------------------------------------------

export const CHARSETS = {
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lower: "abcdefghijklmnopqrstuvwxyz",
  digits: "0123456789",
  // Choisis pour rester sûrs dans un .env, un shell ou une URL encodée : ni
  // guillemets, ni antislash, ni accent grave, ni espace. Les autres caractères
  // peuvent être ajoutés via « caractères imposés ».
  symbols: "!@#$%^&*()-_=+[]{};:,.?/~",
} as const;

/** Caractères facilement confondus à l'écran ou à la saisie. */
export const AMBIGUOUS = "0Oo1lI|";

export type CharCategory = keyof typeof CHARSETS;

export const CATEGORY_LABELS: Record<CharCategory, string> = {
  upper: "Majuscules (A-Z)",
  lower: "Minuscules (a-z)",
  digits: "Chiffres (0-9)",
  symbols: "Caractères spéciaux (!@#$%…)",
};

export const PASSWORD_MIN = 4;
export const PASSWORD_MAX = 128;

export interface PasswordOptions {
  length: number;
  upper: boolean;
  lower: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
  /** Caractères qui doivent figurer au moins une fois (exigence d'un fournisseur). */
  required: string;
  /** Caractères refusés par le fournisseur. */
  forbidden: string;
}

export interface GeneratedSecret {
  value: string;
  /** Entropie estimée en bits (aléa réellement tiré). */
  entropyBits: number;
}

/** Découpe en caractères uniques (points de code), espaces ignorés. */
export function uniqueChars(text: string): string[] {
  const out: string[] = [];
  for (const ch of Array.from(text)) {
    if (/\s/.test(ch) || out.includes(ch)) continue;
    out.push(ch);
  }
  return out;
}

function describeChar(ch: string): string {
  return `« ${ch} »`;
}

/** Pools effectifs par catégorie active, après exclusions. Lève si impossible. */
export function passwordPools(opts: PasswordOptions): {
  categories: string[][];
  pool: string[];
  required: string[];
} {
  const forbidden = new Set(uniqueChars(opts.forbidden));
  if (opts.excludeAmbiguous) for (const ch of AMBIGUOUS) forbidden.add(ch);

  const required = uniqueChars(opts.required);
  for (const ch of required) {
    if (forbidden.has(ch)) {
      throw new GeneratorError(
        AMBIGUOUS.includes(ch) && opts.excludeAmbiguous && !opts.forbidden.includes(ch)
          ? `Le caractère ${describeChar(ch)} est imposé mais exclu comme ambigu.`
          : `Le caractère ${describeChar(ch)} est à la fois imposé et interdit.`,
      );
    }
  }

  const active = (Object.keys(CHARSETS) as CharCategory[]).filter((c) => opts[c]);
  if (active.length === 0) {
    throw new GeneratorError("Sélectionnez au moins une catégorie de caractères.");
  }

  const categories = active.map((c) => {
    const chars = Array.from(CHARSETS[c]).filter((ch) => !forbidden.has(ch));
    if (chars.length === 0) {
      throw new GeneratorError(
        `Tous les caractères de la catégorie « ${CATEGORY_LABELS[c]} » sont exclus.`,
      );
    }
    return chars;
  });
  const pool = categories.flat();
  return { categories, pool, required };
}

/** Longueur minimale compatible avec les options (catégories + imposés). */
export function minPasswordLength(opts: PasswordOptions): number {
  const active = (Object.keys(CHARSETS) as CharCategory[]).filter((c) => opts[c]).length;
  return Math.max(PASSWORD_MIN, active + uniqueChars(opts.required).length);
}

export function passwordEntropy(opts: PasswordOptions): number {
  const { pool, required } = passwordPools(opts);
  const randomLen = opts.length - required.length;
  return randomLen * Math.log2(pool.length);
}

/**
 * Mot de passe aléatoire.
 *
 * Partie aléatoire : chaque caractère est tiré uniformément dans l'union des
 * catégories actives ; un tirage qui ne contient pas au moins un caractère de
 * chaque catégorie est rejeté et recommencé (uniforme parmi les mots de passe
 * valides, contrairement à « un de chaque puis mélange »). Les caractères
 * imposés sont ensuite insérés à des positions aléatoires.
 */
export function generatePassword(opts: PasswordOptions): GeneratedSecret {
  if (!Number.isInteger(opts.length) || opts.length < PASSWORD_MIN || opts.length > PASSWORD_MAX) {
    throw new GeneratorError(
      `La longueur doit être comprise entre ${PASSWORD_MIN} et ${PASSWORD_MAX} caractères.`,
    );
  }
  const { categories, pool, required } = passwordPools(opts);
  const randomLen = opts.length - required.length;
  if (randomLen < categories.length) {
    throw new GeneratorError(
      `Longueur trop courte : ${categories.length + required.length} caractères minimum ` +
        `pour ces catégories et caractères imposés.`,
    );
  }

  const sets = categories.map((c) => new Set(c));
  let chars: string[] = [];
  // La probabilité d'échec d'un tirage est faible ; la borne n'est qu'un garde-fou.
  for (let attempt = 0; ; attempt++) {
    if (attempt >= 10_000) {
      throw new GeneratorError("Génération impossible avec ces contraintes.");
    }
    chars = Array.from({ length: randomLen }, () => pick(pool));
    if (sets.every((s) => chars.some((ch) => s.has(ch)))) break;
  }
  for (const ch of required) {
    chars.splice(randomInt(chars.length + 1), 0, ch);
  }

  return { value: chars.join(""), entropyBits: randomLen * Math.log2(pool.length) };
}

// --- Phrase secrète ----------------------------------------------------------

export const PASSPHRASE_MIN_WORDS = 3;
export const PASSPHRASE_MAX_WORDS = 12;
export const PASSPHRASE_SEPARATORS = ["-", ".", "_", " "] as const;

export interface PassphraseOptions {
  words: number;
  separator: string;
  capitalize: boolean;
  /** Ajoute un chiffre aléatoire à la fin d'un mot tiré au hasard. */
  addDigit: boolean;
}

export function passphraseEntropy(opts: PassphraseOptions): number {
  const perWord = Math.log2(WORDLIST_FR.length);
  return opts.words * perWord + (opts.addDigit ? Math.log2(10 * opts.words) : 0);
}

export function generatePassphrase(opts: PassphraseOptions): GeneratedSecret {
  if (
    !Number.isInteger(opts.words) ||
    opts.words < PASSPHRASE_MIN_WORDS ||
    opts.words > PASSPHRASE_MAX_WORDS
  ) {
    throw new GeneratorError(
      `Le nombre de mots doit être compris entre ${PASSPHRASE_MIN_WORDS} et ${PASSPHRASE_MAX_WORDS}.`,
    );
  }
  const words = Array.from({ length: opts.words }, () => {
    const w = pick(WORDLIST_FR);
    return opts.capitalize ? w[0].toUpperCase() + w.slice(1) : w;
  });
  if (opts.addDigit) {
    const i = randomInt(words.length);
    words[i] += String(randomInt(10));
  }
  return { value: words.join(opts.separator), entropyBits: passphraseEntropy(opts) };
}

// --- Code PIN -----------------------------------------------------------------

export const PIN_MIN = 4;
export const PIN_MAX = 12;

export function generatePin(length: number): GeneratedSecret {
  if (!Number.isInteger(length) || length < PIN_MIN || length > PIN_MAX) {
    throw new GeneratorError(`Le code PIN doit compter entre ${PIN_MIN} et ${PIN_MAX} chiffres.`);
  }
  const value = Array.from({ length }, () => String(randomInt(10))).join("");
  return { value, entropyBits: length * Math.log2(10) };
}

// --- Secrets techniques -------------------------------------------------------

export type TechnicalFormat =
  | "hex128"
  | "hex256"
  | "hex512"
  | "base64-256"
  | "base64url-256"
  | "uuid-v4";

export interface TechnicalFormatInfo {
  id: TechnicalFormat;
  label: string;
  /** Longueur du texte produit. */
  length: number;
  usage: string;
  /** Faux pour l'UUID : identifiant unique, pas un secret. */
  secret: boolean;
}

export const TECHNICAL_FORMATS: readonly TechnicalFormatInfo[] = [
  { id: "hex128", label: "HEX 128 bits", length: 32, usage: "Jeton aléatoire", secret: true },
  { id: "hex256", label: "HEX 256 bits", length: 64, usage: "Secret applicatif", secret: true },
  { id: "hex512", label: "HEX 512 bits", length: 128, usage: "Secret haute entropie", secret: true },
  { id: "base64-256", label: "Base64 256 bits", length: 44, usage: "Secret serveur", secret: true },
  {
    id: "base64url-256",
    label: "Base64URL 256 bits",
    length: 43,
    usage: "Webhooks, tokens, HMAC",
    secret: true,
  },
  {
    id: "uuid-v4",
    label: "UUID v4",
    length: 36,
    usage: "Identifiant unique (non secret)",
    secret: false,
  },
];

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function toBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** UUID v4 (RFC 9562) à partir de 16 octets aléatoires : 122 bits d'aléa. */
function uuidV4(): string {
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variante RFC
  const h = toHex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function generateTechnical(format: TechnicalFormat): GeneratedSecret {
  switch (format) {
    case "hex128":
      return { value: toHex(randomBytes(16)), entropyBits: 128 };
    case "hex256":
      return { value: toHex(randomBytes(32)), entropyBits: 256 };
    case "hex512":
      return { value: toHex(randomBytes(64)), entropyBits: 512 };
    case "base64-256":
      return { value: bytesToBase64(randomBytes(32)), entropyBits: 256 };
    case "base64url-256":
      return { value: toBase64Url(randomBytes(32)), entropyBits: 256 };
    case "uuid-v4":
      return { value: uuidV4(), entropyBits: 122 };
    default:
      throw new GeneratorError("Format de secret inconnu.");
  }
}

// --- Robustesse ----------------------------------------------------------------

export type StrengthLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface Strength {
  level: StrengthLevel;
  label: string;
  /** Remplissage de la jauge, 0 à 1. */
  ratio: number;
}

/**
 * Robustesse d'après l'entropie de la génération (et non d'une analyse du
 * texte) : c'est la mesure pertinente pour un secret tiré aléatoirement.
 */
export function strengthFromEntropy(bits: number): Strength {
  const ratio = Math.max(0.04, Math.min(1, bits / 128));
  if (bits < 28) return { level: 0, label: "Très faible", ratio };
  if (bits < 40) return { level: 1, label: "Faible", ratio };
  if (bits < 60) return { level: 2, label: "Moyen", ratio };
  if (bits < 80) return { level: 3, label: "Robuste", ratio };
  if (bits < 128) return { level: 4, label: "Très robuste", ratio };
  return { level: 5, label: "Excellent", ratio };
}
