// Écran principal du coffre déverrouillé : projets, rubriques, entrées,
// recherche, import/export, réglages.

import { useMemo, useState, type ReactNode } from "react";
import { useVault } from "@/vault/VaultContext";
import { useConfirm } from "@/components/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";
import { SecretValue } from "@/components/SecretValue";
import {
  DownloadIcon,
  EditIcon,
  GridIcon,
  ListIcon,
  LockIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  KeyIcon,
  StarIcon,
  TrashIcon,
} from "@/components/icons";
import { ProjectModal, type ProjectDraft } from "./ProjectModal";
import { EntryModal, type EntryDraft } from "./EntryModal";
import { ImportModal, type ImportPayload } from "./ImportModal";
import { ExportModal } from "./ExportModal";
import { SettingsModal } from "./SettingsModal";
import { GeneratorModal } from "./GeneratorModal";
import { RubricModal } from "./RubricModal";
import { SyncIndicator } from "@/sync/SyncIndicator";
import { ConflictModal } from "@/sync/ConflictModal";
import { useSync } from "@/sync/SyncContext";
import { classifyNameWithRubrics } from "@/vault/classify";
import { documentFileName, saveFileAs } from "@/utils/download";
import {
  loadHomeView,
  loadRecentIds,
  pushRecentId,
  saveHomeView,
  type HomeView,
} from "@/utils/homePrefs";
import { newId, sortRubrics, type Project, type Rubric, type VaultEntry } from "@/vault/types";

// --- Expiration -------------------------------------------------------------

type ExpiryStatus = { kind: "ok" | "soon" | "expired"; label: string };

/** Statut d'expiration lisible (et sa couleur) pour l'horodatage donné. */
function expiryStatus(expiresAt: number): ExpiryStatus {
  const date = new Date(expiresAt).toLocaleDateString("fr-FR");
  const dayMs = 86_400_000;
  const days = Math.ceil((expiresAt - Date.now()) / dayMs);
  if (days < 0) return { kind: "expired", label: `Expirée le ${date}` };
  if (days === 0) return { kind: "soon", label: "Expire aujourd'hui" };
  if (days <= 30) return { kind: "soon", label: `Expire dans ${days} j (${date})` };
  return { kind: "ok", label: `Expire le ${date}` };
}

/**
 * Résumé des entrées « à renouveler » d'un projet : nombre concerné (expirées
 * ou proches de l'échéance) et pire statut rencontré, pour la pastille du lanceur.
 */
function projectExpiry(project: Project): {
  count: number;
  worst: "expired" | "soon" | null;
} {
  let count = 0;
  let worst: "expired" | "soon" | null = null;
  for (const e of project.entries) {
    if (e.expiresAt === undefined) continue;
    const k = expiryStatus(e.expiresAt).kind;
    if (k === "ok") continue;
    count += 1;
    if (k === "expired") worst = "expired";
    else if (worst === null) worst = "soon";
  }
  return { count, worst };
}

/** Tri alphabétique des projets (locale FR, insensible à la casse). */
function byName(a: Project, b: Project): number {
  return a.name.localeCompare(b.name, "fr", { sensitivity: "base" });
}

type ModalState =
  | { type: "project"; project?: Project }
  | { type: "entry"; entry?: VaultEntry; rubric?: Rubric; presetValue?: string }
  | { type: "generator" }
  | { type: "import" }
  | { type: "export" }
  | { type: "settings" }
  | { type: "rubric" }
  | null;

export function VaultScreen() {
  const { data, update, lock, exportBackup, revision } = useVault();
  const sync = useSync();
  const confirm = useConfirm();
  const toast = useToast();

  const projects = useMemo(() => data?.projects ?? [], [data]);
  const rubrics = useMemo(() => data?.rubrics ?? [], [data]);

  // Par défaut : page d'accueil « lanceur » (aucun projet ouvert).
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [rubricFilter, setRubricFilter] = useState<Rubric | null>(null);
  // Filtre « à renouveler » : n'affiche que les entrées expirées ou proches (≤ 30 j).
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [modal, setModal] = useState<ModalState>(null);
  const [lastUsedRubric, setLastUsedRubric] = useState<Rubric | null>(null);
  // Projets ouverts récemment sur cet appareil (identifiants seulement).
  const [recentIds, setRecentIds] = useState<string[]>(loadRecentIds);

  // Liste latérale : épinglés d'abord, puis ordre alphabétique.
  const sortedProjects = useMemo(
    () =>
      [...projects].sort(
        (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || byName(a, b),
      ),
    [projects],
  );

  /** Ouvre un projet depuis l'accueil, la liste ou la recherche. */
  const openProject = (id: string) => {
    setSelectedId(id);
    setQuery("");
    setRubricFilter(null);
    setExpiringOnly(false);
    setRecentIds(pushRecentId(id));
  };

  const selected = useMemo(
    () => projects.find((p) => p.id === selectedId) ?? null,
    [projects, selectedId],
  );

  const q = query.trim().toLowerCase();
  const searching = q.length > 0;
  // Accueil « lanceur » : ni recherche ni projet ouvert → grille d'icônes seule.
  const isHome = !searching && !selected;

  // --- Mutations ------------------------------------------------------------

  const addProject = async (draft: ProjectDraft) => {
    const id = newId();
    const now = Date.now();
    await update((v) => {
      v.projects.push({
        id,
        name: draft.name,
        githubUrl: draft.githubUrl || undefined,
        note: draft.note || undefined,
        icon: draft.icon || undefined,
        entries: [],
        originals: [],
        createdAt: now,
        updatedAt: now,
      });
    });
    setSelectedId(id);
    setRecentIds(pushRecentId(id));
    setModal(null);
    toast.show("Projet créé", "success");
  };

  const editProject = async (project: Project, draft: ProjectDraft) => {
    await update((v) => {
      const p = v.projects.find((x) => x.id === project.id);
      if (!p) return;
      p.name = draft.name;
      p.githubUrl = draft.githubUrl || undefined;
      p.note = draft.note || undefined;
      p.icon = draft.icon || undefined;
      p.updatedAt = Date.now();
    });
    setModal(null);
    toast.show("Projet mis à jour", "success");
  };

  const togglePin = async (project: Project) => {
    const pinned = !project.pinned;
    await update((v) => {
      const p = v.projects.find((x) => x.id === project.id);
      if (!p) return;
      if (pinned) p.pinned = true;
      else delete p.pinned;
    });
    toast.show(pinned ? "Projet épinglé" : "Projet désépinglé", "info");
  };

  const deleteProject = async (project: Project) => {
    const ok = await confirm({
      title: "Supprimer le projet ?",
      message: (
        <>
          <p>
            Le projet « {project.name} » et ses {project.entries.length}{" "}
            entrée(s) seront supprimés.
          </p>
          <div className="callout callout-danger">Action irréversible.</div>
        </>
      ),
      confirmLabel: "Supprimer",
      danger: true,
    });
    if (!ok) return;
    await update((v) => {
      v.projects = v.projects.filter((x) => x.id !== project.id);
    });
    if (selectedId === project.id) {
      setSelectedId(projects.find((p) => p.id !== project.id)?.id ?? null);
    }
    toast.show("Projet supprimé", "info");
  };

  const saveEntry = async (draft: EntryDraft, existing?: VaultEntry) => {
    if (!selected) return;
    const now = Date.now();
    await update((v) => {
      const p = v.projects.find((x) => x.id === selected.id);
      if (!p) return;
      if (existing) {
        const e = p.entries.find((x) => x.id === existing.id);
        if (!e) return;
        e.name = draft.name;
        e.value = draft.value;
        e.rubric = draft.rubric;
        e.kind = draft.kind;
        e.note = draft.note || undefined;
        e.fileName = draft.kind === "value" ? undefined : draft.fileName || undefined;
        e.expiresAt = draft.expiresAt;
        e.updatedAt = now;
      } else {
        p.entries.push({
          id: newId(),
          name: draft.name,
          value: draft.value,
          rubric: draft.rubric,
          kind: draft.kind,
          note: draft.note || undefined,
          fileName: draft.kind === "value" ? undefined : draft.fileName || undefined,
          expiresAt: draft.expiresAt,
          createdAt: now,
          updatedAt: now,
        });
      }
      p.updatedAt = now;
    });
    if (!existing) setLastUsedRubric(draft.rubric);
    setModal(null);
    toast.show(existing ? "Entrée mise à jour" : "Entrée ajoutée", "success");
  };

  const deleteEntry = async (entry: VaultEntry) => {
    if (!selected) return;
    const ok = await confirm({
      title: "Supprimer l'entrée ?",
      message: `« ${entry.name} » sera définitivement supprimée.`,
      confirmLabel: "Supprimer",
      danger: true,
    });
    if (!ok) return;
    await update((v) => {
      const p = v.projects.find((x) => x.id === selected.id);
      if (!p) return;
      p.entries = p.entries.filter((x) => x.id !== entry.id);
      p.updatedAt = Date.now();
    });
    toast.show("Entrée supprimée", "info");
  };

  const addRubric = async (name: string) => {
    const r = name.trim();
    if (!r) return;
    await update((v) => {
      if (!v.rubrics.includes(r)) v.rubrics.push(r);
    });
  };

  const applyImport = async (payload: ImportPayload) => {
    if (!selected) return;
    const now = Date.now();
    await update((v) => {
      const p = v.projects.find((x) => x.id === selected.id);
      if (!p) return;
      for (const imported of payload.entries) {
        if (imported.rubric && !v.rubrics.includes(imported.rubric)) {
          v.rubrics.push(imported.rubric);
        }
        const existing = p.entries.find((e) => e.name === imported.name);
        if (existing && imported.replaceExisting) {
          existing.value = imported.value;
          existing.rubric = imported.rubric;
          existing.kind = imported.kind;
          existing.fileName = imported.fileName;
          existing.updatedAt = now;
        } else if (!existing) {
          p.entries.push({
            id: newId(),
            name: imported.name,
            value: imported.value,
            rubric: imported.rubric,
            kind: imported.kind,
            fileName: imported.fileName,
            createdAt: now,
            updatedAt: now,
          });
        }
        // existing && !replaceExisting : on garde l'existant (aucun écrasement).
      }
      p.originals.push({
        id: newId(),
        kind: payload.original.kind,
        fileName: payload.original.fileName,
        content: payload.original.content,
        importedAt: now,
      });
      p.updatedAt = now;
    });
    setModal(null);
    toast.show(`${payload.entries.length} entrée(s) importée(s)`, "success");
  };

  // --- Téléchargement d'un document (contenu exact, généré sur l'appareil) ---

  const entryFileName = (entry: VaultEntry): string =>
    documentFileName(entry.name, entry.fileName, entry.kind);

  // « Enregistrer sous… » : l'utilisateur choisit le dossier (Bureau ou autre).
  const downloadEntry = async (entry: VaultEntry) => {
    try {
      const result = await saveFileAs(
        entryFileName(entry),
        entry.value,
        entry.kind === "json" ? "application/json" : "text/plain;charset=utf-8",
      );
      if (result === "saved") toast.show("Fichier enregistré", "success");
      else if (result === "downloaded") toast.show("Fichier téléchargé", "success");
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Enregistrement impossible.", "error");
    }
  };

  // --- Rendu d'une entrée ---------------------------------------------------

  const renderEntry = (entry: VaultEntry, projectLabel?: string) => (
    <div className="entry-card" key={entry.id}>
      <div className="entry-top">
        <span className="entry-name">{entry.name}</span>
        <span className="badge badge-accent">{entry.rubric}</span>
        {entry.kind === "json" && <span className="badge">JSON</span>}
        {entry.kind === "file" && (
          <span className="badge">
            {(entry.fileName?.split(".").pop() || "FICHIER").toUpperCase()}
          </span>
        )}
        {entry.expiresAt &&
          (() => {
            const s = expiryStatus(entry.expiresAt);
            const cls =
              s.kind === "expired"
                ? "badge badge-danger"
                : s.kind === "soon"
                  ? "badge badge-warn"
                  : "badge";
            return (
              <span className={cls} title="Date d'expiration">
                {s.label}
              </span>
            );
          })()}
        {projectLabel && <span className="badge">{projectLabel}</span>}
        <div className="spacer" />
        {entry.kind !== "value" && (
          <button
            className="btn-ghost btn-icon btn-sm"
            aria-label="Enregistrer le fichier sous…"
            title={`Enregistrer ${entryFileName(entry)} sous…`}
            onClick={() => downloadEntry(entry)}
          >
            <DownloadIcon />
          </button>
        )}
        <button
          className="btn-ghost btn-icon btn-sm"
          aria-label="Modifier"
          title="Modifier"
          onClick={() => {
            if (projectLabel) setSelectedId(findProjectIdOfEntry(entry.id));
            setModal({ type: "entry", entry });
          }}
        >
          <EditIcon />
        </button>
        <button
          className="btn-ghost btn-icon btn-sm"
          aria-label="Supprimer"
          title="Supprimer"
          onClick={() => {
            if (projectLabel) setSelectedId(findProjectIdOfEntry(entry.id));
            deleteEntry(entry);
          }}
        >
          <TrashIcon />
        </button>
      </div>
      <SecretValue value={entry.value} name={entry.name} />
      {entry.note && <div className="entry-note">{entry.note}</div>}
    </div>
  );

  const findProjectIdOfEntry = (entryId: string): string | null =>
    projects.find((p) => p.entries.some((e) => e.id === entryId))?.id ?? null;

  // --- Résultats de recherche (globale) ------------------------------------

  const searchResults = useMemo(() => {
    if (!searching) return [];
    return projects
      .map((p) => ({
        project: p,
        entries: p.entries.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.rubric.toLowerCase().includes(q) ||
            p.name.toLowerCase().includes(q),
        ),
      }))
      .filter((r) => r.entries.length > 0);
  }, [projects, q, searching]);

  // Projets dont le nom correspond à la recherche : accès direct en tête.
  const matchingProjects = useMemo(
    () =>
      searching
        ? projects.filter((p) => p.name.toLowerCase().includes(q)).sort(byName)
        : [],
    [projects, q, searching],
  );

  // --- Entrées du projet sélectionné, groupées par rubrique ----------------

  const groupedEntries = useMemo(() => {
    if (!selected) return [];
    const filtered = selected.entries.filter(
      (e) =>
        (!rubricFilter || e.rubric === rubricFilter) &&
        (!expiringOnly ||
          (e.expiresAt !== undefined && expiryStatus(e.expiresAt).kind !== "ok")),
    );
    const byRubric = new Map<Rubric, VaultEntry[]>();
    for (const e of filtered) {
      const list = byRubric.get(e.rubric) ?? [];
      list.push(e);
      byRubric.set(e.rubric, list);
    }
    // En mode « à renouveler », on trie par échéance la plus proche d'abord.
    if (expiringOnly) {
      for (const list of byRubric.values()) {
        list.sort((a, b) => (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity));
      }
    }
    // Sections de rubriques présentées par ordre alphabétique (« Autres » en dernier).
    const order = sortRubrics(Array.from(byRubric.keys()));
    return order.map((r) => [r, byRubric.get(r) as VaultEntry[]] as const);
  }, [selected, rubricFilter, expiringOnly]);

  // Toutes les rubriques du coffre (défaut + créées) + d'éventuelles rubriques
  // présentes dans les entrées mais absentes de la liste, par sécurité.
  const filterRubrics = useMemo(() => {
    const set = new Set<Rubric>(rubrics);
    if (selected) selected.entries.forEach((e) => set.add(e.rubric));
    return sortRubrics(Array.from(set));
  }, [rubrics, selected]);

  const createRubric = async (name: string) => {
    await addRubric(name);
    setModal(null);
    setRubricFilter(name.trim());
    toast.show("Rubrique créée", "success");
  };

  // Reclasse les entrées du projet selon les rubriques (règles + rubriques
  // personnalisées). Ne déplace jamais une entrée vers « Autres » : on ne touche
  // qu'aux entrées pour lesquelles une rubrique pertinente est trouvée.
  const reanalyze = async () => {
    if (!selected) return;
    const now = Date.now();
    const plan = selected.entries
      .filter((e) => e.kind === "value")
      .map((e) => ({ entry: e, proposal: classifyNameWithRubrics(e.name, rubrics) }))
      .filter((c) => c.proposal !== "Autres" && c.proposal !== c.entry.rubric);
    if (plan.length === 0) {
      toast.show("Aucune entrée à reclasser", "info");
      return;
    }
    const target = new Map(plan.map((c) => [c.entry.id, c.proposal]));
    await update((v) => {
      const p = v.projects.find((x) => x.id === selected.id);
      if (!p) return;
      for (const e of p.entries) {
        const proposal = target.get(e.id);
        if (proposal && proposal !== e.rubric) {
          e.rubric = proposal;
          e.updatedAt = now;
        }
      }
      p.updatedAt = now;
    });
    toast.show(`${plan.length} entrée(s) reclassée(s)`, "success");
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <button
          type="button"
          className="app-brand"
          title="Accueil (tableau de bord)"
          aria-label="Accueil"
          onClick={() => {
            setSelectedId(null);
            setQuery("");
            setRubricFilter(null);
            setExpiringOnly(false);
          }}
        >
          <img src="/icons/logo-192.png" alt="" />
          <span className="full">JavaVault</span>
        </button>
        <div className="search">
          <SearchIcon />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher (projet, nom, rubrique)…"
            aria-label="Rechercher dans le coffre"
            spellCheck={false}
          />
        </div>
        <div className="spacer" />
        <SyncIndicator />
        <button
          className="btn-ghost btn-icon"
          aria-label="Générateur de mots de passe et secrets"
          title="Générateur de mots de passe et secrets"
          onClick={() => setModal({ type: "generator" })}
        >
          <KeyIcon />
        </button>
        <button
          className="btn-ghost btn-icon"
          aria-label="Réglages"
          title="Réglages"
          onClick={() => setModal({ type: "settings" })}
        >
          <SettingsIcon />
        </button>
        <button
          className="btn-ghost btn-icon"
          aria-label="Verrouiller"
          title="Verrouiller"
          onClick={lock}
        >
          <LockIcon />
        </button>
      </header>

      <div className={`app-body${isHome ? " app-body--home" : ""}`}>
        {!isHome && (
          <aside className="projects-pane">
            <div className="pane-head">
              <h3>Projets</h3>
              <button
                className="btn-ghost btn-icon btn-sm"
                aria-label="Nouveau projet"
                title="Nouveau projet"
                onClick={() => setModal({ type: "project" })}
              >
                <PlusIcon />
              </button>
            </div>
            {projects.length === 0 ? (
              <div className="empty-state text-sm">Aucun projet.</div>
            ) : (
              <ul className="project-list">
                {sortedProjects.map((p) => (
                  <li
                    key={p.id}
                    className="project-item"
                    aria-selected={!searching && p.id === selectedId}
                    tabIndex={0}
                    onClick={() => openProject(p.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openProject(p.id);
                      }
                    }}
                  >
                    <span className="name">
                      {p.pinned && (
                        <span className="pin-mark" aria-label="Épinglé">
                          <StarIcon size={12} filled />
                        </span>
                      )}
                      {p.name}
                    </span>
                    <span className="meta">
                      {p.entries.length} entrée(s)
                      {p.originals.length > 0 && ` · ${p.originals.length} original(aux)`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}

        <main className="content-pane">
          {searching ? (
            <SearchView
              results={searchResults}
              projects={matchingProjects}
              onOpenProject={openProject}
              renderEntry={renderEntry}
              query={query}
            />
          ) : !selected ? (
            projects.length === 0 ? (
              <div className="empty-state">
                <p>Créez votre premier projet pour commencer.</p>
                <button
                  className="btn-primary"
                  onClick={() => setModal({ type: "project" })}
                >
                  <span className="row" style={{ gap: "0.4rem" }}>
                    <PlusIcon /> Nouveau projet
                  </span>
                </button>
              </div>
            ) : (
              <Dashboard
                projects={projects}
                recentIds={recentIds}
                onOpen={openProject}
                onTogglePin={togglePin}
                onCreate={() => setModal({ type: "project" })}
                onEdit={(id) => {
                  const project = projects.find((p) => p.id === id);
                  if (project) setModal({ type: "project", project });
                }}
              />
            )
          ) : (
            <>
              <div className="content-head">
                <div style={{ minWidth: 0 }}>
                  <h2>{selected.name}</h2>
                  {selected.githubUrl && (
                    <a
                      href={selected.githubUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-sm"
                    >
                      {selected.githubUrl}
                    </a>
                  )}
                  {selected.note && (
                    <p className="muted text-sm" style={{ marginTop: "0.3rem" }}>
                      {selected.note}
                    </p>
                  )}
                </div>
                <div className="spacer" />
                <div className="content-actions">
                  <button onClick={() => setModal({ type: "entry" })}>
                    <span className="row" style={{ gap: "0.35rem" }}>
                      <PlusIcon /> Entrée
                    </span>
                  </button>
                  <button onClick={() => setModal({ type: "import" })}>Importer</button>
                  <button onClick={() => setModal({ type: "export" })}>
                    <span className="row" style={{ gap: "0.35rem" }}>
                      <DownloadIcon /> Exporter
                    </span>
                  </button>
                  <button
                    className="btn-ghost btn-icon"
                    aria-label="Modifier le projet"
                    title="Modifier le projet"
                    onClick={() => setModal({ type: "project", project: selected })}
                  >
                    <EditIcon />
                  </button>
                  <button
                    className="btn-ghost btn-icon"
                    aria-label="Supprimer le projet"
                    title="Supprimer le projet"
                    onClick={() => deleteProject(selected)}
                  >
                    <TrashIcon />
                  </button>
                </div>
              </div>

              <div className="rubric-filter">
                {/* Filtre par rubrique : menu déroulant (compact, tous écrans). */}
                <select
                  className="rubric-select"
                  aria-label="Filtrer par rubrique"
                  value={rubricFilter ?? ""}
                  onChange={(e) => setRubricFilter(e.target.value || null)}
                >
                  <option value="">Toutes les rubriques</option>
                  {filterRubrics.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  className="chip"
                  style={{ borderStyle: "dashed", color: "var(--accent)" }}
                  onClick={() => setModal({ type: "rubric" })}
                >
                  <PlusIcon size={14} /> Rubrique
                </button>
                <button
                  className="chip"
                  aria-pressed={expiringOnly}
                  style={{ marginLeft: "auto" }}
                  title="N'afficher que les entrées expirées ou proches de l'échéance (≤ 30 j)"
                  onClick={() => setExpiringOnly((v) => !v)}
                >
                  ⏳ À renouveler
                </button>
                <button
                  className="chip"
                  title="Reclasser les entrées selon les rubriques (y compris les nouvelles)"
                  onClick={reanalyze}
                >
                  Analyser
                </button>
              </div>

              {selected.entries.length === 0 ? (
                <div className="empty-state">
                  <p>Ce projet est vide.</p>
                  <div className="row" style={{ justifyContent: "center" }}>
                    <button
                      className="btn-primary"
                      onClick={() => setModal({ type: "entry" })}
                    >
                      Ajouter une entrée
                    </button>
                    <button onClick={() => setModal({ type: "import" })}>
                      Importer un .env / JSON
                    </button>
                  </div>
                </div>
              ) : groupedEntries.length === 0 ? (
                <div className="empty-state">
                  {expiringOnly ? (
                    <>
                      <p>
                        Aucune entrée expirée ou proche de l'échéance
                        {rubricFilter ? ` dans « ${rubricFilter} »` : ""}. 🎉
                      </p>
                      <button onClick={() => setExpiringOnly(false)}>
                        Afficher toutes les entrées
                      </button>
                    </>
                  ) : (
                    <>
                      <p>
                        Aucune entrée dans la rubrique « {rubricFilter} » pour ce
                        projet.
                      </p>
                      <button
                        className="btn-primary"
                        onClick={() => setModal({ type: "entry" })}
                      >
                        Ajouter une entrée ici
                      </button>
                    </>
                  )}
                </div>
              ) : (
                groupedEntries.map(([rubric, entries]) => (
                  <section className="rubric-group" key={rubric}>
                    <h4>{rubric}</h4>
                    {entries.map((e) => renderEntry(e))}
                  </section>
                ))
              )}
            </>
          )}
        </main>
      </div>

      {modal?.type === "project" && (
        <ProjectModal
          initial={modal.project}
          onClose={() => setModal(null)}
          onSave={(draft) =>
            modal.project ? editProject(modal.project, draft) : addProject(draft)
          }
        />
      )}
      {modal?.type === "entry" && selected && (
        <EntryModal
          rubrics={rubrics}
          initial={modal.entry}
          presetValue={modal.presetValue}
          defaultRubric={rubricFilter ?? lastUsedRubric ?? undefined}
          onClose={() => setModal(null)}
          onSave={(draft) => saveEntry(draft, modal.entry)}
          onAddRubric={addRubric}
        />
      )}
      {modal?.type === "import" && selected && (
        <ImportModal
          rubrics={rubrics}
          existingNames={new Set(selected.entries.map((e) => e.name))}
          onClose={() => setModal(null)}
          onConfirm={applyImport}
        />
      )}
      {modal?.type === "export" && selected && (
        <ExportModal
          project={selected}
          onClose={() => setModal(null)}
          onExportBackup={exportBackup}
        />
      )}
      {modal?.type === "generator" && (
        <GeneratorModal
          projects={projects}
          defaultProjectId={selectedId}
          onClose={() => setModal(null)}
          onSaveToProject={(projectId, value) => {
            openProject(projectId);
            setModal({ type: "entry", presetValue: value });
          }}
        />
      )}
      {modal?.type === "settings" && (
        <SettingsModal onClose={() => setModal(null)} />
      )}
      {modal?.type === "rubric" && (
        <RubricModal
          existing={rubrics}
          onClose={() => setModal(null)}
          onCreate={createRubric}
        />
      )}
      {sync.status === "conflict" && <ConflictModal />}

      {/* révision utilisée pour forcer un rafraîchissement cohérent si besoin */}
      <span hidden data-revision={revision} />
    </div>
  );
}

// --- Tableau de bord (accueil : épinglés, récents, tous les projets) --------

/** Icône d'un projet (image ou initiale), avec la pastille « à renouveler ». */
function ProjectIcon({ project, withDot = false }: { project: Project; withDot?: boolean }) {
  const expiry = withDot ? projectExpiry(project) : null;
  return (
    <span className="launcher-icon">
      {project.icon ? (
        <img src={project.icon} alt="" />
      ) : (
        <span className="icon-placeholder">
          {project.name.trim().charAt(0).toUpperCase() || "?"}
        </span>
      )}
      {expiry?.worst && (
        <span
          className={`launcher-dot launcher-dot--${expiry.worst}`}
          title={
            expiry.worst === "expired"
              ? `${expiry.count} entrée(s) expirée(s) ou à renouveler`
              : `${expiry.count} entrée(s) à renouveler bientôt`
          }
          aria-label={`${expiry.count} entrée(s) à renouveler`}
        >
          {expiry.count}
        </span>
      )}
    </span>
  );
}

type TileActions = {
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onTogglePin: (project: Project) => void;
};

/** Boutons secondaires d'un projet (épingler, modifier). */
function ProjectActions({
  project,
  onEdit,
  onTogglePin,
}: { project: Project } & Omit<TileActions, "onOpen">) {
  return (
    <div className="launcher-actions">
      <button
        type="button"
        className={`launcher-action${project.pinned ? " is-pinned" : ""}`}
        onClick={() => onTogglePin(project)}
        aria-pressed={!!project.pinned}
        aria-label={project.pinned ? `Désépingler ${project.name}` : `Épingler ${project.name}`}
        title={project.pinned ? "Retirer des épinglés" : "Épingler en haut de l'accueil"}
      >
        <StarIcon size={15} filled={!!project.pinned} />
      </button>
      <button
        type="button"
        className="launcher-action"
        onClick={() => onEdit(project.id)}
        aria-label={`Modifier ${project.name}`}
        title="Modifier le projet / l'icône"
      >
        <EditIcon size={15} />
      </button>
    </div>
  );
}

function ProjectTile({ project, ...actions }: { project: Project } & TileActions) {
  return (
    <div className="launcher-cell">
      <button
        type="button"
        className="launcher-tile"
        onClick={() => actions.onOpen(project.id)}
        title={project.name}
      >
        <ProjectIcon project={project} withDot />
        <span className="launcher-name">{project.name}</span>
      </button>
      <ProjectActions project={project} {...actions} />
    </div>
  );
}

function ProjectRow({ project, ...actions }: { project: Project } & TileActions) {
  const expiry = projectExpiry(project);
  return (
    <li className="launcher-row">
      <button
        type="button"
        className="launcher-row-main"
        onClick={() => actions.onOpen(project.id)}
        title={project.name}
      >
        <ProjectIcon project={project} />
        <span className="launcher-row-text">
          <span className="launcher-name">{project.name}</span>
          <span className="muted text-sm">{project.entries.length} entrée(s)</span>
        </span>
        {expiry.worst && (
          <span
            className={`badge ${expiry.worst === "expired" ? "badge-danger" : "badge-warn"}`}
          >
            {expiry.count} à renouveler
          </span>
        )}
      </button>
      <ProjectActions project={project} {...actions} />
    </li>
  );
}

function HomeSection({
  title,
  actions,
  children,
}: {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="home-section">
      <div className="home-section-head">
        <h4 className="home-section-title">{title}</h4>
        {actions}
      </div>
      {children}
    </section>
  );
}

function Dashboard({
  projects,
  recentIds,
  onOpen,
  onCreate,
  onEdit,
  onTogglePin,
}: {
  projects: Project[];
  recentIds: string[];
  onOpen: (id: string) => void;
  onCreate: () => void;
  onEdit: (id: string) => void;
  onTogglePin: (project: Project) => void;
}) {
  const [view, setView] = useState<HomeView>(loadHomeView);
  const changeView = (next: HomeView) => {
    setView(next);
    saveHomeView(next);
  };

  const pinned = useMemo(() => projects.filter((p) => p.pinned).sort(byName), [projects]);
  // Récents : hors épinglés (déjà en tête), dans l'ordre d'ouverture.
  const recents = useMemo(() => {
    const byId = new Map(projects.map((p) => [p.id, p]));
    return recentIds
      .map((id) => byId.get(id))
      .filter((p): p is Project => !!p && !p.pinned)
      .slice(0, 6);
  }, [projects, recentIds]);
  const all = useMemo(() => [...projects].sort(byName), [projects]);

  const actions: TileActions = { onOpen, onEdit, onTogglePin };

  return (
    <div className="home">
      {pinned.length > 0 && (
        <HomeSection title="Épinglés">
          <div className="launcher-grid launcher-grid--lg">
            {pinned.map((p) => (
              <ProjectTile key={p.id} project={p} {...actions} />
            ))}
          </div>
        </HomeSection>
      )}

      {recents.length > 0 && (
        <HomeSection title="Récents">
          <div className="launcher-grid launcher-grid--md">
            {recents.map((p) => (
              <ProjectTile key={p.id} project={p} {...actions} />
            ))}
          </div>
        </HomeSection>
      )}

      <HomeSection
        title={`Tous les projets (${all.length})`}
        actions={
          <div className="home-section-tools">
            <button
              type="button"
              className="btn-sm"
              onClick={onCreate}
              title="Nouveau projet"
            >
              <span className="row" style={{ gap: "0.3rem" }}>
                <PlusIcon size={14} /> Nouveau
              </span>
            </button>
            <div className="segmented" role="group" aria-label="Affichage">
              <button
                type="button"
                className="btn-ghost btn-icon btn-sm"
                aria-pressed={view === "grid"}
                aria-label="Affichage en icônes"
                title="Icônes"
                onClick={() => changeView("grid")}
              >
                <GridIcon />
              </button>
              <button
                type="button"
                className="btn-ghost btn-icon btn-sm"
                aria-pressed={view === "list"}
                aria-label="Affichage en liste"
                title="Liste"
                onClick={() => changeView("list")}
              >
                <ListIcon />
              </button>
            </div>
          </div>
        }
      >
        {pinned.length === 0 && (
          <p className="muted text-sm home-hint">
            Astuce : épinglez vos projets favoris avec <StarIcon size={12} /> pour les
            garder en haut de l'accueil.
          </p>
        )}
        {view === "grid" ? (
          <div className="launcher-grid launcher-grid--sm">
            {all.map((p) => (
              <ProjectTile key={p.id} project={p} {...actions} />
            ))}
          </div>
        ) : (
          <ul className="launcher-list">
            {all.map((p) => (
              <ProjectRow key={p.id} project={p} {...actions} />
            ))}
          </ul>
        )}
      </HomeSection>
    </div>
  );
}

// --- Vue de recherche --------------------------------------------------------

function SearchView({
  results,
  projects,
  onOpenProject,
  renderEntry,
  query,
}: {
  results: { project: Project; entries: VaultEntry[] }[];
  projects: Project[];
  onOpenProject: (id: string) => void;
  renderEntry: (entry: VaultEntry, projectLabel?: string) => ReactNode;
  query: string;
}) {
  if (results.length === 0 && projects.length === 0) {
    return (
      <div className="empty-state">
        Aucun résultat pour « {query.trim()} ».
      </div>
    );
  }
  return (
    <>
      <p className="muted text-sm" style={{ marginBottom: "1rem" }}>
        Résultats pour « {query.trim()} »
      </p>
      {projects.length > 0 && (
        <section className="home-section">
          <h4 className="home-section-title">Projets</h4>
          <div className="project-chips">
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                className="project-chip"
                onClick={() => onOpenProject(p.id)}
              >
                <ProjectIcon project={p} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {results.map(({ project, entries }) => (
        <section className="rubric-group" key={project.id}>
          <h4>{project.name}</h4>
          {entries.map((e) => renderEntry(e, project.name))}
        </section>
      ))}
    </>
  );
}
