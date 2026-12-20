// Préférences d'affichage de l'accueil, propres à l'appareil.
//
// Seuls des identifiants de projets (UUID aléatoires) et un choix d'affichage
// sont stockés en localStorage : aucun nom, aucune valeur, rien de déchiffré.

const RECENTS_KEY = "javavault:recent-projects";
const VIEW_KEY = "javavault:home-view";
const MAX_RECENTS = 8;

export type HomeView = "grid" | "list";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage indisponible (navigation privée…) : préférence non conservée.
  }
}

/** Identifiants des projets ouverts récemment, du plus récent au plus ancien. */
export function loadRecentIds(): string[] {
  const ids = read<unknown>(RECENTS_KEY, []);
  return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : [];
}

/** Place le projet en tête des récents et renvoie la nouvelle liste. */
export function pushRecentId(id: string): string[] {
  const next = [id, ...loadRecentIds().filter((x) => x !== id)].slice(0, MAX_RECENTS);
  write(RECENTS_KEY, next);
  return next;
}

export function loadHomeView(): HomeView {
  return read<unknown>(VIEW_KEY, "grid") === "list" ? "list" : "grid";
}

export function saveHomeView(view: HomeView): void {
  write(VIEW_KEY, view);
}
