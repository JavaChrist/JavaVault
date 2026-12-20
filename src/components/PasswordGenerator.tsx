// Générateur de mots de passe et de secrets (mot de passe, phrase secrète,
// code PIN, secret technique). Réutilisé par la modale autonome et par le
// formulaire d'entrée.
//
// Sécurité : la valeur générée ne vit que dans l'état React de ce composant
// (mémoire vive). Elle n'est ni journalisée, ni envoyée, ni stockée : seules les
// préférences de génération sont mémorisées (voir generator/prefs.ts).

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import {
  CATEGORY_LABELS,
  CHARSETS,
  GeneratorError,
  PASSPHRASE_MAX_WORDS,
  PASSPHRASE_MIN_WORDS,
  PASSWORD_MAX,
  PASSWORD_MIN,
  PIN_MAX,
  PIN_MIN,
  TECHNICAL_FORMATS,
  generatePassphrase,
  generatePassword,
  generatePin,
  generateTechnical,
  minPasswordLength,
  strengthFromEntropy,
  type CharCategory,
  type GeneratedSecret,
} from "@/generator/generator";
import {
  PASSWORD_PRESETS,
  loadGeneratorPrefs,
  saveGeneratorPrefs,
  type GeneratorMode,
  type GeneratorPrefs,
} from "@/generator/prefs";
import { copySecret } from "@/utils/clipboard";
import { useToast } from "./ToastProvider";
import { CopyIcon, EyeIcon, EyeOffIcon, RefreshIcon } from "./icons";

const MODES: { id: GeneratorMode; label: string }[] = [
  { id: "password", label: "Mot de passe" },
  { id: "passphrase", label: "Phrase secrète" },
  { id: "pin", label: "Code PIN" },
  { id: "technical", label: "Secret technique" },
];

const SEPARATOR_LABELS: Record<string, string> = {
  "-": "Tiret -",
  ".": "Point .",
  _: "Souligné _",
  " ": "Espace",
};

const CLEAR_AFTER_MS = 30_000;

function generate(prefs: GeneratorPrefs): GeneratedSecret {
  // HTTPS obligatoire (localhost est considéré comme sûr par les navigateurs).
  if (typeof window !== "undefined" && window.isSecureContext === false) {
    throw new GeneratorError("Génération désactivée : une connexion HTTPS est requise.");
  }
  switch (prefs.mode) {
    case "password":
      return generatePassword(prefs.password);
    case "passphrase":
      return generatePassphrase(prefs.passphrase);
    case "pin":
      return generatePin(prefs.pinLength);
    case "technical":
      return generateTechnical(prefs.technical);
  }
}

interface PasswordGeneratorProps {
  /** Action principale optionnelle (ex. « Utiliser ce mot de passe »). */
  onUse?: (value: string) => void;
  useLabel?: string;
}

export function PasswordGenerator({ onUse, useLabel = "Utiliser" }: PasswordGeneratorProps) {
  const toast = useToast();
  const uid = useId();
  const [prefs, setPrefs] = useState<GeneratorPrefs>(loadGeneratorPrefs);
  const [revealed, setRevealed] = useState(false);
  const [nonce, setNonce] = useState(0);

  // Génération instantanée et synchrone à chaque modification des paramètres
  // (ou clic sur « Régénérer ») : aucune valeur périmée n'est affichée.
  const { result, error } = useMemo((): {
    result: GeneratedSecret | null;
    error: string | null;
  } => {
    void nonce;
    try {
      return { result: generate(prefs), error: null };
    } catch (e) {
      return {
        result: null,
        error: e instanceof GeneratorError ? e.message : "Génération impossible.",
      };
    }
  }, [prefs, nonce]);

  // Les préférences (jamais la valeur) sont mémorisées sur l'appareil.
  useEffect(() => saveGeneratorPrefs(prefs), [prefs]);

  const update = useCallback((patch: Partial<GeneratorPrefs>) => {
    setPrefs((p) => ({ ...p, ...patch }));
  }, []);
  const updatePassword = (patch: Partial<GeneratorPrefs["password"]>) =>
    setPrefs((p) => ({ ...p, password: { ...p.password, ...patch } }));
  const updatePassphrase = (patch: Partial<GeneratorPrefs["passphrase"]>) =>
    setPrefs((p) => ({ ...p, passphrase: { ...p.passphrase, ...patch } }));

  const strength = result ? strengthFromEntropy(result.entropyBits) : null;
  const technical = TECHNICAL_FORMATS.find((f) => f.id === prefs.technical);
  const pwMin = useMemo(() => minPasswordLength(prefs.password), [prefs.password]);
  const preset = PASSWORD_PRESETS.find((p) => p.length === prefs.password.length);

  const onCopy = async () => {
    if (!result) return;
    const { copied, clearScheduled } = await copySecret(result.value, CLEAR_AFTER_MS);
    if (!copied) toast.show("Copie impossible sur ce navigateur.", "error");
    else
      toast.show(
        clearScheduled ? "Copié · effacement du presse-papiers dans 30 s" : "Copié",
        "success",
      );
  };

  const panelProps = (mode: GeneratorMode) => ({
    className: `gen-section gen-panel${prefs.mode === mode ? "" : " is-hidden"}`,
    "aria-hidden": prefs.mode !== mode,
  });

  const masked = result ? "•".repeat(Math.min(result.value.length, 48)) : "";

  return (
    <div className="generator">
      <div className="gen-tabs" role="tablist" aria-label="Type de secret">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={prefs.mode === m.id}
            className="gen-tab"
            onClick={() => update({ mode: m.id })}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="gen-output" aria-live="polite">
        <code className={`gen-value${revealed ? " revealed" : ""}`} data-testid="gen-value">
          {result ? (revealed ? result.value : masked) : "—"}
        </code>
        <div className="gen-output-actions">
          <button
            type="button"
            className="btn-ghost btn-icon btn-sm"
            aria-pressed={revealed}
            aria-label={revealed ? "Masquer" : "Afficher"}
            title={revealed ? "Masquer" : "Afficher"}
            onClick={() => setRevealed((v) => !v)}
            disabled={!result}
          >
            {revealed ? <EyeOffIcon /> : <EyeIcon />}
          </button>
          <button
            type="button"
            className="btn-ghost btn-icon btn-sm"
            aria-label="Copier"
            title="Copier"
            onClick={onCopy}
            disabled={!result}
          >
            <CopyIcon />
          </button>
          <button
            type="button"
            className="btn-ghost btn-icon btn-sm"
            aria-label="Régénérer"
            title="Régénérer"
            onClick={() => setNonce((n) => n + 1)}
            disabled={!!error}
          >
            <RefreshIcon />
          </button>
        </div>
      </div>

      {error ? (
        <div className="inline-error" role="alert">
          {error}
        </div>
      ) : (
        strength &&
        result && (
          <div className="gen-strength">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span className={`gen-strength-label lvl-${strength.level}`}>
                {strength.label}
              </span>
              <span className="muted text-sm">
                ≈ {Math.floor(result.entropyBits)} bits d'entropie · {result.value.length}{" "}
                caractères
              </span>
            </div>
            <div className="gen-meter" aria-hidden="true">
              <div
                className={`gen-meter-fill lvl-${strength.level}`}
                style={{ width: `${strength.ratio * 100}%` }}
              />
            </div>
          </div>
        )
      )}

        {/* Les 4 panneaux sont superposés dans la même cellule de grille : la
          hauteur reste celle du plus grand, quel que soit l'onglet actif. */}
      <div className="gen-panels">
        <div {...panelProps("password")}>
            <div className="gen-presets">
              {PASSWORD_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="gen-preset"
                  aria-pressed={prefs.password.length === p.length}
                  onClick={() => updatePassword({ length: p.length })}
                >
                  <strong>{p.label}</strong>
                  <span>
                    {p.length} car. · {p.usage}
                  </span>
                </button>
              ))}
              <button
                type="button"
                className="gen-preset"
                aria-pressed={!preset}
                onClick={() => document.getElementById(`${uid}-len`)?.focus()}
              >
                <strong>Personnalisé</strong>
                <span>
                  {PASSWORD_MIN} à {PASSWORD_MAX} car. · Contraintes spécifiques
                </span>
              </button>
            </div>

            <div className="gen-slider">
              <label htmlFor={`${uid}-len`}>Longueur</label>
              <input
                id={`${uid}-len`}
                type="range"
                min={PASSWORD_MIN}
                max={PASSWORD_MAX}
                value={prefs.password.length}
                onChange={(e) => updatePassword({ length: Number(e.target.value) })}
              />
              <input
                type="number"
                className="gen-number"
                min={PASSWORD_MIN}
                max={PASSWORD_MAX}
                value={prefs.password.length}
                aria-label="Longueur exacte"
                onChange={(e) => {
                  const n = Math.round(Number(e.target.value));
                  if (Number.isFinite(n))
                    updatePassword({ length: Math.min(PASSWORD_MAX, Math.max(PASSWORD_MIN, n)) });
                }}
              />
            </div>
            {prefs.password.length < pwMin && (
              <p className="muted text-sm">Minimum {pwMin} caractères avec ces réglages.</p>
            )}

            <div className="gen-checks">
              {(Object.keys(CHARSETS) as CharCategory[]).map((c) => (
                <label key={c} className="gen-check">
                  <input
                    type="checkbox"
                    checked={prefs.password[c]}
                    onChange={(e) => updatePassword({ [c]: e.target.checked })}
                  />
                  {CATEGORY_LABELS[c]}
                </label>
              ))}
              <label className="gen-check">
                <input
                  type="checkbox"
                  checked={prefs.password.excludeAmbiguous}
                  onChange={(e) => updatePassword({ excludeAmbiguous: e.target.checked })}
                />
                Exclure les caractères ambigus (0 O o 1 l I |)
              </label>
            </div>

            <details className="gen-advanced" open={!!(prefs.password.required || prefs.password.forbidden)}>
              <summary>Contraintes du fournisseur</summary>
              <div className="field">
                <label htmlFor={`${uid}-req`}>Caractères imposés (chacun au moins une fois)</label>
                <input
                  id={`${uid}-req`}
                  className="mono"
                  value={prefs.password.required}
                  onChange={(e) => updatePassword({ required: e.target.value })}
                  placeholder="ex. #"
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
              <div className="field">
                <label htmlFor={`${uid}-forb`}>Caractères interdits</label>
                <input
                  id={`${uid}-forb`}
                  className="mono"
                  value={prefs.password.forbidden}
                  onChange={(e) => updatePassword({ forbidden: e.target.value })}
                  placeholder={"ex. <>'\"\\"}
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
              <p className="muted text-sm">
                Spéciaux par défaut : <code>{CHARSETS.symbols}</code> (sans guillemets ni
                antislash, pour rester sûrs dans un .env ou un shell).
              </p>
            </details>
          </div>

          <div {...panelProps("passphrase")}>
            <div className="gen-slider">
              <label htmlFor={`${uid}-words`}>Nombre de mots</label>
              <input
                id={`${uid}-words`}
                type="range"
                min={PASSPHRASE_MIN_WORDS}
                max={PASSPHRASE_MAX_WORDS}
                value={prefs.passphrase.words}
                onChange={(e) => updatePassphrase({ words: Number(e.target.value) })}
              />
              <span className="gen-count">{prefs.passphrase.words}</span>
            </div>
            <div className="field">
              <span className="gen-label">Séparateur</span>
              <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
                {Object.entries(SEPARATOR_LABELS).map(([sep, label]) => (
                  <button
                    key={label}
                    type="button"
                    className="chip"
                    aria-pressed={prefs.passphrase.separator === sep}
                    onClick={() => updatePassphrase({ separator: sep })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="gen-checks">
              <label className="gen-check">
                <input
                  type="checkbox"
                  checked={prefs.passphrase.capitalize}
                  onChange={(e) => updatePassphrase({ capitalize: e.target.checked })}
                />
                Majuscule en tête de chaque mot
              </label>
              <label className="gen-check">
                <input
                  type="checkbox"
                  checked={prefs.passphrase.addDigit}
                  onChange={(e) => updatePassphrase({ addDigit: e.target.checked })}
                />
                Ajouter un chiffre
              </label>
            </div>
            <p className="muted text-sm">
              Mots tirés dans une liste de 4 096 mots français courants (12 bits par mot).
              Mémorisable, idéal pour le mot de passe maître d'un appareil.
            </p>
          </div>

          <div {...panelProps("pin")}>
            <div className="gen-slider">
              <label htmlFor={`${uid}-pin`}>Nombre de chiffres</label>
              <input
                id={`${uid}-pin`}
                type="range"
                min={PIN_MIN}
                max={PIN_MAX}
                value={prefs.pinLength}
                onChange={(e) => update({ pinLength: Number(e.target.value) })}
              />
              <span className="gen-count">{prefs.pinLength}</span>
            </div>
            <p className="muted text-sm">
              Un code PIN n'est sûr que sur un appareil ou une application qui limite le
              nombre d'essais.
            </p>
          </div>

          <div {...panelProps("technical")}>
            <div className="gen-formats" role="radiogroup" aria-label="Format">
              {TECHNICAL_FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={prefs.technical === f.id}
                  className="gen-preset"
                  onClick={() => update({ technical: f.id })}
                >
                  <strong>{f.label}</strong>
                  <span>
                    {f.length} car. · {f.usage}
                  </span>
                </button>
              ))}
            </div>
            {technical && !technical.secret ? (
              <p className="callout callout-warning">
                Un UUID est un identifiant unique, pas un secret : ne l'utilisez pas comme
                clé ou mot de passe.
              </p>
            ) : (
              <p className="muted text-sm">
                Pour une clé de chiffrement, préférez une clé dédiée générée par{" "}
                <code>crypto.subtle.generateKey()</code> plutôt qu'un secret texte.
              </p>
            )}
          </div>

      </div>

      <div className="gen-footer">
        <button type="button" onClick={onCopy} disabled={!result}>
          <span className="row" style={{ gap: "0.35rem" }}>
            <CopyIcon /> Copier
          </span>
        </button>
        {onUse && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => result && onUse(result.value)}
            disabled={!result}
          >
            {useLabel}
          </button>
        )}
      </div>
    </div>
  );
}
