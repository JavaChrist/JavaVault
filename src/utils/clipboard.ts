// Copie presse-papiers avec repli si l'API Clipboard n'est pas disponible.
// Note : l'effacement automatique (copySecret) est « au mieux » : il dépend du
// navigateur (fenêtre active, permissions) et n'est jamais promis comme garanti.

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // repli ci-dessous
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

let pendingClear: ReturnType<typeof setTimeout> | null = null;

/**
 * Copie un secret puis tente d'effacer le presse-papiers après `clearAfterMs`,
 * seulement s'il contient encore ce secret (quand la lecture est permise).
 * Renvoie `copied` et `clearScheduled` (faux si l'API ne permet pas d'écrire
 * plus tard, auquel cas l'interface ne promet pas d'effacement).
 */
export async function copySecret(
  text: string,
  clearAfterMs = 30_000,
): Promise<{ copied: boolean; clearScheduled: boolean }> {
  const copied = await copyText(text);
  if (!copied || !navigator.clipboard?.writeText) {
    return { copied, clearScheduled: false };
  }
  if (pendingClear) clearTimeout(pendingClear);
  pendingClear = setTimeout(async () => {
    pendingClear = null;
    try {
      if (navigator.clipboard.readText) {
        // Ne pas écraser ce que l'utilisateur a copié entre-temps.
        const current = await navigator.clipboard.readText();
        if (current !== text) return;
      }
    } catch {
      // Lecture refusée : on efface quand même, par prudence.
    }
    try {
      await navigator.clipboard.writeText("");
    } catch {
      // Fenêtre inactive ou permission refusée : effacement impossible.
    }
  }, clearAfterMs);
  return { copied, clearScheduled: true };
}
