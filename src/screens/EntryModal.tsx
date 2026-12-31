// Création / édition d'une entrée (clé, variable, document JSON…).

import { useRef, useState, type FocusEvent } from "react";
import { Modal } from "@/components/Modal";
import { useConfirm } from "@/components/ConfirmProvider";
import { classifyJson, classifyName } from "@/vault/classify";
import { useToast } from "@/components/ToastProvider";
import { DownloadIcon, FileIcon, KeyIcon } from "@/components/icons";
import { PasswordGenerator } from "@/components/PasswordGenerator";
import {
  documentFileName,
  formatSize,
  MAX_ATTACHMENT_BYTES,
  readFileAsText,
  saveFileAs,
} from "@/utils/download";
import { sortRubrics, type EntryKind, type Rubric, type VaultEntry } from "@/vault/types";

export interface EntryDraft {
  name: string;
  value: string;
  rubric: Rubric;
  kind: EntryKind;
  note: string;
  /** Nom du fichier joint (documents JSON / fichiers), utilisé au téléchargement. */
  fileName: string;
  /** Date d'expiration (horodatage ms) ou undefined si aucune. */
  expiresAt?: number;
}

/** Horodatage ms → valeur d'un <input type="date"> (yyyy-mm-dd), '' si absent. */
function toDateInput(ts?: number): string {
  if (!ts) return "";
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Valeur d'<input type="date"> → horodatage ms (minuit local) ou undefined. */
function fromDateInput(value: string): number | undefined {
  if (!value) return undefined;
  const ts = new Date(`${value}T00:00:00`).getTime();
  return Number.isNaN(ts) ? undefined : ts;
}

interface EntryModalProps {
  rubrics: Rubric[];
  initial?: VaultEntry;
  /** Valeur pré-remplie (secret venant du générateur autonome). */
  presetValue?: string;
  defaultRubric?: Rubric;
  onClose: () => void;
  onSave: (draft: EntryDraft) => void;
  onAddRubric: (name: string) => void;
}

const NEW_RUBRIC = "__new__";

export function EntryModal({
  rubrics,
  initial,
  presetValue,
  defaultRubric,
  onClose,
  onSave,
  onAddRubric,
}: EntryModalProps) {
  const confirm = useConfirm();
  const toast = useToast();
  const [name, setName] = useState(initial?.name ?? "");
  const [value, setValue] = useState(initial?.value ?? presetValue ?? "");
  const [showGenerator, setShowGenerator] = useState(false);
  const [rubric, setRubric] = useState<Rubric>(
    initial?.rubric ?? defaultRubric ?? rubrics[0] ?? "Autres",
  );
  const [kind, setKind] = useState<EntryKind>(initial?.kind ?? "value");
  const [note, setNote] = useState(initial?.note ?? "");
  const [fileName, setFileName] = useState(initial?.fileName ?? "");
  // Separate from fileName so clearing the name while renaming keeps the card.
  const [hasFile, setHasFile] = useState(Boolean(initial?.fileName));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [expires, setExpires] = useState(toDateInput(initial?.expiresAt));
  const [newRubric, setNewRubric] = useState("");
  const [addingRubric, setAddingRubric] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Suggestion automatique de rubrique tant que l'utilisateur n'a pas choisi.
  // Ref (pas du state) : le blur du nom et le change du <select> peuvent
  // arriver dans le même tick (clic dans « Valeur » après une sélection), et
  // un state React serait alors encore faux → classifyName écrasait la rubrique
  // par « Autres ».
  const rubricTouchedRef = useRef(Boolean(initial));
  const markRubricTouched = () => {
    rubricTouchedRef.current = true;
  };

  const dirty =
    name !== (initial?.name ?? "") ||
    value !== (initial?.value ?? "") ||
    note !== (initial?.note ?? "") ||
    fileName !== (initial?.fileName ?? "") ||
    expires !== toDateInput(initial?.expiresAt) ||
    rubric !== (initial?.rubric ?? defaultRubric ?? rubrics[0] ?? "Autres") ||
    kind !== (initial?.kind ?? "value");

  const requestClose = async () => {
    if (!dirty) return onClose();
    const ok = await confirm({
      title: "Abandonner les modifications ?",
      message: "Les changements non enregistrés seront perdus.",
      confirmLabel: "Abandonner",
      cancelLabel: "Continuer l'édition",
      danger: true,
    });
    if (ok) onClose();
  };

  const onNameBlur = (e: FocusEvent<HTMLInputElement>) => {
    const next = e.relatedTarget;
    if (next instanceof HTMLElement && next.id === "e-rubric") return;
    const currentName = e.currentTarget.value.trim();
    if (!currentName) return;
    // Microtâche : laisse pointerdown/change du <select> marquer « touched »
    // avant d'éventuellement proposer une rubrique.
    queueMicrotask(() => {
      if (!rubricTouchedRef.current) {
        setRubric(classifyName(currentName));
      }
    });
  };

  const onRubricChange = (val: string) => {
    if (val === NEW_RUBRIC) {
      setAddingRubric(true);
      return;
    }
    markRubricTouched();
    setRubric(val);
  };

  const confirmNewRubric = () => {
    const r = newRubric.trim();
    if (!r) return;
    onAddRubric(r);
    setRubric(r);
    markRubricTouched();
    setAddingRubric(false);
    setNewRubric("");
  };

  // Joindre un fichier : remplit le contenu (octets exacts en UTF-8) et retient
  // son nom. Lecture locale uniquement, rien n'est envoyé.
  const onPickFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await readFileAsText(file, MAX_ATTACHMENT_BYTES);
      setValue(text);
      setFileName(file.name);
      setHasFile(true);
      if (!name.trim()) setName(file.name);
      if (!rubricTouchedRef.current) {
        setRubric(
          kind === "json" ? classifyJson(file.name, text) : classifyName(file.name),
        );
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lecture du fichier impossible.");
    }
  };

  // « Enregistrer sous… » : le contenu en cours de saisie, dans le dossier choisi.
  const saveDocumentAs = async () => {
    if (!value) return;
    try {
      const result = await saveFileAs(
        documentFileName(name, fileName, kind),
        value,
        kind === "json" ? "application/json" : "text/plain;charset=utf-8",
      );
      if (result === "saved") toast.show("Fichier enregistré", "success");
      else if (result === "downloaded") toast.show("Fichier téléchargé", "success");
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Enregistrement impossible.", "error");
    }
  };

  const fileExt = (
    /\.([a-z0-9]{1,10})$/i.exec(documentFileName(name, fileName, kind))?.[1] ??
    "fichier"
  ).toUpperCase();

  // Secret issu du générateur : confirmation avant d'écraser une valeur existante.
  const applyGenerated = async (generated: string) => {
    if (value && value !== generated) {
      const ok = await confirm({
        title: initial ? "Remplacer le secret actuel ?" : "Remplacer la valeur saisie ?",
        message: initial
          ? "La valeur enregistrée sera remplacée par le nouveau secret dès que vous cliquerez sur « Enregistrer ». Pensez à la mettre à jour chez le fournisseur."
          : "La valeur déjà saisie sera remplacée par le secret généré.",
        confirmLabel: "Remplacer",
        cancelLabel: "Conserver",
        danger: true,
      });
      if (!ok) return;
    }
    setValue(generated);
    setShowGenerator(false);
    setError(null);
    toast.show(initial ? "Nouveau secret prêt à enregistrer" : "Secret inséré", "success");
  };

  const save = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Le nom est obligatoire.");
      return;
    }
    if (!value) {
      setError("La valeur ou le contenu est obligatoire.");
      return;
    }
    onSave({
      name: trimmedName,
      value,
      rubric,
      kind,
      note,
      fileName: hasFile ? fileName.trim() : "",
      expiresAt: fromDateInput(expires),
    });
  };

  return (
    <Modal
      title={initial ? "Modifier l'entrée" : "Nouvelle entrée"}
      onClose={requestClose}
      footer={
        <>
          <button type="button" onClick={requestClose}>
            Annuler
          </button>
          <button type="button" className="btn-primary" onClick={save}>
            {initial ? "Enregistrer" : "Ajouter"}
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="e-name">Nom exact</label>
        <input
          id="e-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={onNameBlur}
          autoFocus
          spellCheck={false}
          placeholder="ex. FIREBASE_API_KEY"
          className="mono"
        />
      </div>

      <div className="row" style={{ gap: "0.75rem", alignItems: "flex-end" }}>
        <div className="field" style={{ flex: 1, marginBottom: 0 }}>
          <label htmlFor="e-rubric">Rubrique</label>
          {addingRubric ? (
            <div className="row">
              <input
                value={newRubric}
                onChange={(e) => setNewRubric(e.target.value)}
                placeholder="Nom de la rubrique"
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && confirmNewRubric()}
              />
              <button type="button" className="btn-sm" onClick={confirmNewRubric}>
                OK
              </button>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setAddingRubric(false)}
              >
                ✕
              </button>
            </div>
          ) : (
            <select
              id="e-rubric"
              value={rubric}
              onPointerDown={markRubricTouched}
              onFocus={markRubricTouched}
              onChange={(e) => onRubricChange(e.target.value)}
            >
              {sortRubrics(rubrics).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
              <option value={NEW_RUBRIC}>+ Nouvelle rubrique…</option>
            </select>
          )}
        </div>
        <div className="field" style={{ width: 150, marginBottom: 0 }}>
          <label htmlFor="e-kind">Type</label>
          <select
            id="e-kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as EntryKind)}
          >
            <option value="value">Valeur / clé</option>
            <option value="json">Document JSON</option>
            {initial?.kind === "file" && <option value="file">Fichier texte</option>}
          </select>
        </div>
      </div>

      {kind !== "value" && (
        <div className="field" style={{ marginTop: "0.9rem", marginBottom: 0 }}>
          <label htmlFor={hasFile ? "e-filename" : "e-file-pick"}>Document</label>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            accept={kind === "json" ? ".json,application/json" : undefined}
            onChange={(e) => {
              onPickFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          {hasFile ? (
            <div className="file-card">
              <div className="file-card-icon">
                <FileIcon size={20} />
              </div>
              <div className="file-card-info">
                <input
                  id="e-filename"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  spellCheck={false}
                  aria-label="Nom du fichier"
                  className="mono"
                />
                <div className="file-card-meta">
                  {fileExt} · {formatSize(value)}
                </div>
              </div>
              <div className="file-card-actions">
                <button
                  type="button"
                  className="btn-sm"
                  onClick={saveDocumentAs}
                  disabled={!value}
                  title="Choisir le dossier (Bureau ou autre)"
                >
                  <span className="row" style={{ gap: "0.35rem" }}>
                    <DownloadIcon /> Enregistrer sous…
                  </span>
                </button>
                <button
                  type="button"
                  className="btn-sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Remplacer
                </button>
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => {
                    setFileName("");
                    setHasFile(false);
                  }}
                  title="Détacher le fichier (le contenu reste)"
                >
                  Retirer
                </button>
              </div>
            </div>
          ) : (
            <div className="row" style={{ gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                id="e-file-pick"
                type="button"
                onClick={() => fileInputRef.current?.click()}
              >
                <span className="row" style={{ gap: "0.35rem" }}>
                  <FileIcon /> Choisir un fichier…
                </span>
              </button>
              <button
                type="button"
                onClick={saveDocumentAs}
                disabled={!value}
                title="Enregistrer le contenu saisi dans le dossier de votre choix"
              >
                <span className="row" style={{ gap: "0.35rem" }}>
                  <DownloadIcon /> Enregistrer sous…
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="field" style={{ marginTop: "0.9rem" }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <label htmlFor="e-value">
            {kind === "json"
              ? "Contenu JSON (ou collez-le)"
              : kind === "file"
                ? "Contenu du fichier"
                : "Valeur ou contenu"}
          </label>
          {kind === "value" && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              aria-expanded={showGenerator}
              onClick={() => setShowGenerator((v) => !v)}
            >
              <span className="row" style={{ gap: "0.35rem" }}>
                <KeyIcon /> {showGenerator ? "Fermer le générateur" : "Générer"}
              </span>
            </button>
          )}
        </div>
        {kind === "value" && showGenerator && (
          <div className="gen-inline">
            <PasswordGenerator
              onUse={applyGenerated}
              useLabel={initial ? "Remplacer par ce secret" : "Utiliser ce secret"}
            />
          </div>
        )}
        <textarea
          id="e-value"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          spellCheck={false}
          placeholder={
            kind === "json"
              ? '{ "type": "service_account", … }'
              : "Clés multilignes, guillemets et caractères spéciaux préservés."
          }
          style={{ minHeight: kind === "value" ? 110 : 160 }}
        />
      </div>

      <div className="field">
        <label htmlFor="e-expires">Date d'expiration (facultatif)</label>
        <div className="row" style={{ alignItems: "center" }}>
          <input
            id="e-expires"
            type="date"
            value={expires}
            onChange={(e) => setExpires(e.target.value)}
            style={{ maxWidth: 220 }}
          />
          {expires && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => setExpires("")}
            >
              Effacer
            </button>
          )}
        </div>
        <p className="muted text-sm" style={{ marginTop: "0.3rem" }}>
          Utile pour une clé API : une alerte visuelle s'affiche à l'approche de
          l'échéance.
        </p>
      </div>

      <div className="field">
        <label htmlFor="e-note">Note (facultatif)</label>
        <textarea
          id="e-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="À quoi sert cette entrée ?"
          style={{ minHeight: 70 }}
        />
      </div>

      {error && <div className="inline-error">{error}</div>}
    </Modal>
  );
}
