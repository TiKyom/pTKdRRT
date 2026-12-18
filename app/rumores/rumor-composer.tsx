"use client";

import { useState } from "react";
import { publishRumor } from "@/app/actions/rumors";

export function RumorComposer() {
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [error, setError] = useState("");

  async function readDimensions(file: File | undefined) {
    setError("");
    setDimensions({ width: 0, height: 0 });
    if (!file) return;

    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > 12000 || bitmap.height > 12000) {
        setError("La imagen no puede superar 12.000 px por lado.");
      } else {
        setDimensions({ width: bitmap.width, height: bitmap.height });
      }
      bitmap.close();
    } catch {
      setError("No se pudo leer la resolución de la imagen.");
    }
  }

  return (
    <form action={publishRumor} className="rumor-compose">
      <input name="image_width" type="hidden" value={dimensions.width || ""} />
      <input name="image_height" type="hidden" value={dimensions.height || ""} />
      <label htmlFor="rumor-body">¿Qué secreto quieres compartir?</label>
      <textarea id="rumor-body" name="body" maxLength={5000} placeholder="Escribe tu rumor sin revelar tu identidad…" required rows={5} />
      <div className="rumor-compose-footer">
        <label className="rumor-file">
          Añadir imagen
          <small>Máximo 8 MB · Se conserva la proporción original</small>
          <input
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            name="image"
            onChange={(event) => void readDimensions(event.currentTarget.files?.[0])}
            type="file"
          />
        </label>
        <button type="submit">Publicar anónimamente</button>
      </div>
      {error && <p className="rumor-composer-error" role="alert">{error}</p>}
      <p>Tu publicación no mostrará nombre ni cuenta.</p>
    </form>
  );
}
