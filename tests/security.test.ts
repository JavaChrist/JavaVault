// Exigences de sécurité vérifiables automatiquement : pas de Math.random,
// aucun accès réseau ni journalisation dans le générateur, préférences sans
// secret, effacement du presse-papiers.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PREFS, saveGeneratorPrefs, loadGeneratorPrefs } from "@/generator/prefs";
import { copySecret } from "@/utils/clipboard";

const ROOT = join(__dirname, "..", "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}

const GENERATOR_FILES = [
  ...files(join(ROOT, "generator")),
  join(ROOT, "components", "PasswordGenerator.tsx"),
  join(ROOT, "screens", "GeneratorModal.tsx"),
];

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("analyse statique", () => {
  it("Math.random() n'est appelé nulle part dans l'application", () => {
    for (const f of files(ROOT)) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/Math\.random\s*\(/);
    }
  });

  it("le générateur ne fait ni appel réseau, ni log, ni stockage de valeur", () => {
    const forbidden =
      /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts)\b|console\.|indexedDB|sessionStorage/;
    for (const f of GENERATOR_FILES) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(forbidden);
    }
  });

  it("seul prefs.ts touche au localStorage", () => {
    for (const f of GENERATOR_FILES.filter((x) => !x.endsWith("prefs.ts"))) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/localStorage/);
    }
  });

  it("le moteur n'importe que des modules locaux (fonctionne hors connexion)", () => {
    for (const f of files(join(ROOT, "generator"))) {
      const imports = [...readFileSync(f, "utf8").matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
      for (const spec of imports) expect(spec, f).toMatch(/^(\.\/|@\/)/);
    }
  });
});

describe("préférences", () => {
  it("ne mémorise que des réglages, jamais une valeur générée", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    const polluted = { ...DEFAULT_PREFS, value: "S3cr3t-généré", lastSecret: "x" };
    saveGeneratorPrefs(polluted as typeof DEFAULT_PREFS);
    const raw = store.get("javavault:generator-prefs")!;
    expect(raw).not.toContain("S3cr3t");
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(
      ["mode", "passphrase", "password", "pinLength", "technical"].sort(),
    );
    expect(loadGeneratorPrefs()).toEqual(DEFAULT_PREFS);
  });

  it("une préférence corrompue retombe sur les valeurs par défaut", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => JSON.stringify({ mode: "evil", password: { length: 9999, upper: "oui" } }),
      setItem: () => undefined,
    });
    expect(loadGeneratorPrefs()).toEqual(DEFAULT_PREFS);
  });
});

describe("presse-papiers", () => {
  function fakeClipboard() {
    const state = { text: "" };
    const clipboard = {
      writeText: vi.fn(async (t: string) => void (state.text = t)),
      readText: vi.fn(async () => state.text),
    };
    vi.stubGlobal("navigator", { clipboard });
    return { state, clipboard };
  }

  it("efface le secret après le délai", async () => {
    vi.useFakeTimers();
    const { state } = fakeClipboard();
    const res = await copySecret("secret-123", 30_000);
    expect(res).toEqual({ copied: true, clearScheduled: true });
    expect(state.text).toBe("secret-123");
    await vi.advanceTimersByTimeAsync(29_000);
    expect(state.text).toBe("secret-123");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(state.text).toBe("");
  });

  it("n'écrase pas ce que l'utilisateur a copié entre-temps", async () => {
    vi.useFakeTimers();
    const { state } = fakeClipboard();
    await copySecret("secret-123", 30_000);
    state.text = "autre chose";
    await vi.advanceTimersByTimeAsync(30_000);
    expect(state.text).toBe("autre chose");
  });
});
