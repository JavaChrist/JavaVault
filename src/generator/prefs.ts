// Préférences du générateur, propres à l'appareil (localStorage).
//
// Seuls les RÉGLAGES sont conservés (mode, longueur, catégories…), jamais une
// valeur générée. Les champs sont validés à la lecture : une préférence
// corrompue retombe sur la valeur par défaut.

import {
  PASSPHRASE_MAX_WORDS,
  PASSPHRASE_MIN_WORDS,
  PASSPHRASE_SEPARATORS,
  PASSWORD_MAX,
  PASSWORD_MIN,
  PIN_MAX,
  PIN_MIN,
  TECHNICAL_FORMATS,
  type PassphraseOptions,
  type PasswordOptions,
  type TechnicalFormat,
} from "./generator";

const KEY = "javavault:generator-prefs";

export type GeneratorMode = "password" | "passphrase" | "pin" | "technical";

export interface GeneratorPrefs {
  mode: GeneratorMode;
  password: PasswordOptions;
  passphrase: PassphraseOptions;
  pinLength: number;
  technical: TechnicalFormat;
}

export const PASSWORD_PRESETS = [
  { id: "standard", label: "Standard", length: 20, usage: "Comptes et sites web" },
  { id: "strong", label: "Renforcé", length: 32, usage: "Administration, serveurs, NAS" },
  { id: "max", label: "Maximal", length: 64, usage: "Services sensibles" },
] as const;

export const DEFAULT_PREFS: GeneratorPrefs = {
  mode: "password",
  password: {
    length: 20,
    upper: true,
    lower: true,
    digits: true,
    symbols: true,
    excludeAmbiguous: false,
    required: "",
    forbidden: "",
  },
  passphrase: { words: 6, separator: "-", capitalize: false, addDigit: false },
  pinLength: 6,
  technical: "base64url-256",
};

const MODES: GeneratorMode[] = ["password", "passphrase", "pin", "technical"];

function int(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : fallback;
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}
function str(v: unknown, fallback: string, maxLen = 256): string {
  return typeof v === "string" && v.length <= maxLen ? v : fallback;
}

export function sanitizePrefs(raw: unknown): GeneratorPrefs {
  const d = DEFAULT_PREFS;
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const p = (r.password && typeof r.password === "object" ? r.password : {}) as Record<
    string,
    unknown
  >;
  const pp = (r.passphrase && typeof r.passphrase === "object" ? r.passphrase : {}) as Record<
    string,
    unknown
  >;
  return {
    mode: MODES.includes(r.mode as GeneratorMode) ? (r.mode as GeneratorMode) : d.mode,
    password: {
      length: int(p.length, PASSWORD_MIN, PASSWORD_MAX, d.password.length),
      upper: bool(p.upper, d.password.upper),
      lower: bool(p.lower, d.password.lower),
      digits: bool(p.digits, d.password.digits),
      symbols: bool(p.symbols, d.password.symbols),
      excludeAmbiguous: bool(p.excludeAmbiguous, d.password.excludeAmbiguous),
      required: str(p.required, d.password.required),
      forbidden: str(p.forbidden, d.password.forbidden),
    },
    passphrase: {
      words: int(pp.words, PASSPHRASE_MIN_WORDS, PASSPHRASE_MAX_WORDS, d.passphrase.words),
      separator: (PASSPHRASE_SEPARATORS as readonly string[]).includes(pp.separator as string)
        ? (pp.separator as string)
        : d.passphrase.separator,
      capitalize: bool(pp.capitalize, d.passphrase.capitalize),
      addDigit: bool(pp.addDigit, d.passphrase.addDigit),
    },
    pinLength: int(r.pinLength, PIN_MIN, PIN_MAX, d.pinLength),
    technical: TECHNICAL_FORMATS.some((f) => f.id === r.technical)
      ? (r.technical as TechnicalFormat)
      : d.technical,
  };
}

export function loadGeneratorPrefs(): GeneratorPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    return sanitizePrefs(raw ? JSON.parse(raw) : null);
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveGeneratorPrefs(prefs: GeneratorPrefs): void {
  try {
    // Construction explicite : seuls des réglages partent en stockage.
    localStorage.setItem(KEY, JSON.stringify(sanitizePrefs(prefs)));
  } catch {
    // Stockage indisponible : préférences non conservées.
  }
}
