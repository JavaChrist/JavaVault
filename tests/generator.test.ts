// Générateur : longueurs, catégories, exclusions, configurations impossibles,
// distribution, phrases secrètes, PIN, formats techniques, robustesse.
import { describe, expect, it } from "vitest";
import {
  AMBIGUOUS,
  CHARSETS,
  GeneratorError,
  TECHNICAL_FORMATS,
  generatePassphrase,
  generatePassword,
  generatePin,
  generateTechnical,
  minPasswordLength,
  passwordEntropy,
  strengthFromEntropy,
  type PasswordOptions,
} from "@/generator/generator";
import { WORDLIST_FR } from "@/generator/wordlist-fr";

const ALL: PasswordOptions = {
  length: 20,
  upper: true,
  lower: true,
  digits: true,
  symbols: true,
  excludeAmbiguous: false,
  required: "",
  forbidden: "",
};

const has = (value: string, set: string) => Array.from(value).some((c) => set.includes(c));

describe("mot de passe", () => {
  it("respecte exactement chaque longueur de 4 à 128", () => {
    for (let length = 4; length <= 128; length++) {
      expect(Array.from(generatePassword({ ...ALL, length }).value)).toHaveLength(length);
    }
  });

  it("garantit au moins un caractère de chaque catégorie, même en longueur minimale", () => {
    for (let i = 0; i < 2000; i++) {
      const { value } = generatePassword({ ...ALL, length: 4 });
      expect(has(value, CHARSETS.upper)).toBe(true);
      expect(has(value, CHARSETS.lower)).toBe(true);
      expect(has(value, CHARSETS.digits)).toBe(true);
      expect(has(value, CHARSETS.symbols)).toBe(true);
    }
  });

  it("n'utilise que les catégories sélectionnées", () => {
    const opts = { ...ALL, upper: false, symbols: false, length: 64 };
    for (let i = 0; i < 300; i++) {
      expect(generatePassword(opts).value).toMatch(/^[a-z0-9]{64}$/);
    }
  });

  it("n'emploie jamais un caractère interdit ni ambigu exclu", () => {
    const forbidden = "aeiouAEIOU#$&";
    const opts = { ...ALL, length: 128, forbidden, excludeAmbiguous: true };
    for (let i = 0; i < 300; i++) {
      const { value } = generatePassword(opts);
      expect(has(value, forbidden)).toBe(false);
      expect(has(value, AMBIGUOUS)).toBe(false);
    }
  });

  it("insère toujours les caractères imposés, même hors catégories", () => {
    const opts = { ...ALL, symbols: false, required: "§#", length: 12 };
    for (let i = 0; i < 500; i++) {
      const { value } = generatePassword(opts);
      expect(value).toContain("§");
      expect(value).toContain("#");
      expect(Array.from(value)).toHaveLength(12);
    }
  });

  it("refuse les configurations impossibles avec un message clair", () => {
    const cases: [Partial<PasswordOptions>, RegExp][] = [
      [{ upper: false, lower: false, digits: false, symbols: false }, /au moins une catégorie/],
      [{ upper: false, lower: false, symbols: false, forbidden: "0123456789" }, /sont exclus/],
      [{ required: "#", forbidden: "#" }, /imposé et interdit/],
      [{ required: "0", excludeAmbiguous: true }, /exclu comme ambigu/],
      [{ length: 5, required: "§€" }, /trop courte/],
      [{ length: 3 }, /entre 4 et 128/],
      [{ length: 129 }, /entre 4 et 128/],
      [{ length: 12.5 }, /entre 4 et 128/],
    ];
    for (const [patch, message] of cases) {
      expect(() => generatePassword({ ...ALL, ...patch })).toThrow(GeneratorError);
      expect(() => generatePassword({ ...ALL, ...patch })).toThrow(message);
    }
  });

  it("calcule la longueur minimale compatible", () => {
    expect(minPasswordLength(ALL)).toBe(4);
    expect(minPasswordLength({ ...ALL, required: "§€!" })).toBe(7);
  });

  it("distribue uniformément les caractères (khi-deux)", () => {
    const opts = { ...ALL, upper: false, digits: false, symbols: false, length: 26 };
    const counts = new Map<string, number>();
    const runs = 4000;
    for (let i = 0; i < runs; i++) {
      for (const ch of generatePassword(opts).value) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
    const total = runs * 26;
    const expected = total / 26;
    const chi = [...counts.values()].reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
    expect(counts.size).toBe(26);
    expect(chi).toBeLessThan(65); // ddl = 25, p ≈ 0,00002
  });

  it("annonce une entropie cohérente avec le pool", () => {
    const pool = 26 + 26 + 10 + CHARSETS.symbols.length;
    expect(passwordEntropy(ALL)).toBeCloseTo(20 * Math.log2(pool), 6);
    expect(generatePassword(ALL).entropyBits).toBeCloseTo(20 * Math.log2(pool), 6);
  });

  it("ne produit pas de doublons sur 10 000 tirages", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 10_000; i++) seen.add(generatePassword(ALL).value);
    expect(seen.size).toBe(10_000);
  });
});

describe("phrase secrète", () => {
  it("la liste compte 4 096 mots uniques en a-z (12 bits par mot)", () => {
    expect(WORDLIST_FR).toHaveLength(4096);
    expect(new Set(WORDLIST_FR).size).toBe(4096);
    for (const w of WORDLIST_FR) expect(w).toMatch(/^[a-z]{4,8}$/);
  });

  it("respecte nombre de mots, séparateur, majuscules et chiffre", () => {
    const { value, entropyBits } = generatePassphrase({
      words: 6,
      separator: "-",
      capitalize: false,
      addDigit: false,
    });
    const parts = value.split("-");
    expect(parts).toHaveLength(6);
    for (const p of parts) expect(WORDLIST_FR).toContain(p);
    expect(entropyBits).toBe(72);

    for (let i = 0; i < 200; i++) {
      const v = generatePassphrase({ words: 4, separator: ".", capitalize: true, addDigit: true })
        .value;
      const words = v.split(".");
      expect(words).toHaveLength(4);
      for (const w of words) expect(w).toMatch(/^[A-Z][a-z]+\d?$/);
      expect((v.match(/\d/g) ?? []).length).toBe(1);
    }
  });

  it("refuse un nombre de mots hors limites", () => {
    expect(() =>
      generatePassphrase({ words: 2, separator: "-", capitalize: false, addDigit: false }),
    ).toThrow(GeneratorError);
    expect(() =>
      generatePassphrase({ words: 13, separator: "-", capitalize: false, addDigit: false }),
    ).toThrow(GeneratorError);
  });
});

describe("code PIN", () => {
  it("ne contient que des chiffres, à la bonne longueur", () => {
    for (let n = 4; n <= 12; n++) expect(generatePin(n).value).toMatch(new RegExp(`^\\d{${n}}$`));
    expect(() => generatePin(3)).toThrow(GeneratorError);
    expect(() => generatePin(13)).toThrow(GeneratorError);
  });
});

describe("secrets techniques", () => {
  const patterns: Record<string, RegExp> = {
    hex128: /^[0-9a-f]{32}$/,
    hex256: /^[0-9a-f]{64}$/,
    hex512: /^[0-9a-f]{128}$/,
    "base64-256": /^[A-Za-z0-9+/]{43}=$/,
    "base64url-256": /^[A-Za-z0-9_-]{43}$/,
    "uuid-v4": /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  };

  it("chaque format a la longueur et l'alphabet annoncés", () => {
    for (const f of TECHNICAL_FORMATS) {
      for (let i = 0; i < 200; i++) {
        const { value } = generateTechnical(f.id);
        expect(value).toHaveLength(f.length);
        expect(value).toMatch(patterns[f.id]);
      }
    }
  });

  it("Base64 256 bits se décode en 32 octets", () => {
    const { value } = generateTechnical("base64-256");
    expect(Buffer.from(value, "base64")).toHaveLength(32);
    const url = generateTechnical("base64url-256").value;
    expect(Buffer.from(url, "base64url")).toHaveLength(32);
  });
});

describe("robustesse", () => {
  it("classe selon l'entropie", () => {
    expect(strengthFromEntropy(19.9).label).toBe("Très faible");
    expect(strengthFromEntropy(30).label).toBe("Faible");
    expect(strengthFromEntropy(50).label).toBe("Moyen");
    expect(strengthFromEntropy(72).label).toBe("Robuste");
    expect(strengthFromEntropy(100).label).toBe("Très robuste");
    expect(strengthFromEntropy(256).label).toBe("Excellent");
    expect(strengthFromEntropy(256).ratio).toBe(1);
  });
});
