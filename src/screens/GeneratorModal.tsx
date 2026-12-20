// Générateur autonome, accessible depuis l'en-tête du coffre.
// « Enregistrer dans le coffre » ouvre le formulaire de nouvelle entrée du
// projet choisi, pré-rempli : l'enregistrement passe donc par le chiffrement
// existant du coffre, comme toute autre entrée.

import { useState } from "react";
import { Modal } from "@/components/Modal";
import { PasswordGenerator } from "@/components/PasswordGenerator";
import type { Project } from "@/vault/types";

interface GeneratorModalProps {
  projects: Project[];
  defaultProjectId?: string | null;
  onClose: () => void;
  onSaveToProject: (projectId: string, value: string) => void;
}

export function GeneratorModal({
  projects,
  defaultProjectId,
  onClose,
  onSaveToProject,
}: GeneratorModalProps) {
  const sorted = [...projects].sort((a, b) =>
    a.name.localeCompare(b.name, "fr", { sensitivity: "base" }),
  );
  const [projectId, setProjectId] = useState(
    (defaultProjectId && projects.some((p) => p.id === defaultProjectId)
      ? defaultProjectId
      : sorted[0]?.id) ?? "",
  );

  return (
    <Modal title="Générateur de mots de passe et secrets" onClose={onClose} maxWidth={620}>
      <PasswordGenerator
        onUse={
          projectId ? (value) => onSaveToProject(projectId, value) : undefined
        }
        useLabel="Enregistrer dans le coffre"
      />
      {sorted.length > 0 ? (
        <div className="field gen-target">
          <label htmlFor="gen-project">Projet de destination</label>
          <select
            id="gen-project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="muted text-sm gen-target">
          Créez un projet pour enregistrer un secret généré dans le coffre.
        </p>
      )}
      <p className="muted text-sm">
        Généré localement avec Web Crypto. Aucun historique : la valeur disparaît à la
        fermeture si elle n'est pas enregistrée.
      </p>
    </Modal>
  );
}
