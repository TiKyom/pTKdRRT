"use client";

import { useState } from "react";
import { publishForumPost, publishForumReply } from "@/app/actions/forum";

export function ForumPostComposer() {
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
    <form action={publishForumPost} className="forum-composer">
      <input name="image_width" type="hidden" value={dimensions.width || ""} />
      <input name="image_height" type="hidden" value={dimensions.height || ""} />
      <textarea aria-label="Publicación del foro" maxLength={5000} name="body" placeholder="¿Qué está pasando?" required rows={3} />
      <div className="forum-composer-footer">
        <label className="forum-image-button">
          <span aria-hidden="true">▧</span>
          <span className="sr-only">Añadir imagen</span>
          <input
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            name="image"
            onChange={(event) => void readDimensions(event.currentTarget.files?.[0])}
            type="file"
          />
        </label>
        <button type="submit">Publicar</button>
      </div>
      {error && <p className="forum-composer-error" role="alert">{error}</p>}
    </form>
  );
}

export function ForumReplyComposer({ postId }: { postId: string }) {
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  async function readDimensions(file: File | undefined) {
    setDimensions({ width: 0, height: 0 });
    if (!file) return;
    const bitmap = await createImageBitmap(file);
    setDimensions({ width: bitmap.width, height: bitmap.height });
    bitmap.close();
  }

  return (
    <form action={publishForumReply} className="forum-reply-composer">
      <input name="post_id" type="hidden" value={postId} />
      <input name="image_width" type="hidden" value={dimensions.width || ""} />
      <input name="image_height" type="hidden" value={dimensions.height || ""} />
      <textarea aria-label="Respuesta" maxLength={2000} name="body" placeholder="Escribe una respuesta…" required rows={3} />
      <div className="forum-composer-footer">
        <label className="forum-image-button">
          <span aria-hidden="true">▧</span>
          <span className="sr-only">Añadir imagen</span>
          <input
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            name="image"
            onChange={(event) => void readDimensions(event.currentTarget.files?.[0])}
            type="file"
          />
        </label>
        <button type="submit">Responder</button>
      </div>
    </form>
  );
}
