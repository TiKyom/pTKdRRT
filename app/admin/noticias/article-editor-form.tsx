"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { createArticle, updateArticle } from "@/app/actions/news";
import type { Article } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/client";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

type UploadedImage = { url: string; width: number; height: number };

async function uploadImage(file: File): Promise<UploadedImage> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Usa una imagen JPG, PNG, WebP, GIF o AVIF.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("La imagen supera el límite de 8 MB.");
  }

  const dimensions = await createImageBitmap(file);
  const { width, height } = dimensions;
  dimensions.close();
  if (width > 12000 || height > 12000) {
    throw new Error("La imagen no puede superar 12.000 px por lado.");
  }

  const extension = file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${crypto.randomUUID()}.${extension}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("news-images").upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    if (error.message.toLowerCase().includes("bucket not found")) {
      throw new Error("Falta crear el almacenamiento de fotos. Ejecuta la migración 202612180002_news_images.sql en el SQL Editor de Supabase y vuelve a intentar.");
    }
    throw new Error(error.message);
  }
  const { data } = supabase.storage.from("news-images").getPublicUrl(path);
  return { url: data.publicUrl, width, height };
}

export function ArticleEditorForm({ article }: { article?: Article }) {
  const [content, setContent] = useState(article?.content ?? "");
  const [cover, setCover] = useState<UploadedImage | null>(
    article?.image_url && article.image_width && article.image_height
      ? { url: article.image_url, width: article.image_width, height: article.image_height }
      : null,
  );
  const [coverUrl, setCoverUrl] = useState(article?.image_url ?? "");
  const [coverDimensions, setCoverDimensions] = useState({
    width: article?.image_width ?? 0,
    height: article?.image_height ?? 0,
  });
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingInline, setIsUploadingInline] = useState(false);
  const [isUploadingAuthor, setIsUploadingAuthor] = useState(false);
  const [authorImage, setAuthorImage] = useState<UploadedImage | null>(
    article?.author_image_url && article.author_image_width && article.author_image_height
      ? {
          url: article.author_image_url,
          width: article.author_image_width,
          height: article.author_image_height,
        }
      : null,
  );
  const [authorImageUrl, setAuthorImageUrl] = useState(article?.author_image_url ?? "");
  const [authorImageDimensions, setAuthorImageDimensions] = useState({
    width: article?.author_image_width ?? 0,
    height: article?.author_image_height ?? 0,
  });
  const [uploadError, setUploadError] = useState("");
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const action = article ? updateArticle : createArticle;

  async function handleUpload(file: File, kind: "cover" | "inline" | "author") {
    const setUploading =
      kind === "cover"
        ? setIsUploadingCover
        : kind === "author"
          ? setIsUploadingAuthor
          : setIsUploadingInline;
    setUploading(true);
    setUploadError("");
    try {
      const image = await uploadImage(file);
      if (kind === "cover") {
        setCover(image);
        setCoverUrl(image.url);
        setCoverDimensions({ width: image.width, height: image.height });
      } else if (kind === "author") {
        setAuthorImage(image);
        setAuthorImageUrl(image.url);
        setAuthorImageDimensions({ width: image.width, height: image.height });
      } else {
        const alt = file.name.replace(/\.[^.]+$/, "").replace(/[\]\\\n]/g, " ").trim() || "Fotografía";
        const block = `![${alt}|${image.width}x${image.height}](${image.url})`;
        const textarea = contentRef.current;
        const start = textarea?.selectionStart ?? content.length;
        const end = textarea?.selectionEnd ?? content.length;
        const prefix = content.slice(0, start);
        const suffix = content.slice(end);
        const separatorBefore = prefix && !prefix.endsWith("\n\n") ? "\n\n" : "";
        const separatorAfter = suffix && !suffix.startsWith("\n\n") ? "\n\n" : "";
        const nextContent = `${prefix}${separatorBefore}${block}${separatorAfter}${suffix}`;
        setContent(nextContent);
        requestAnimationFrame(() => {
          const cursor = prefix.length + separatorBefore.length + block.length + separatorAfter.length;
          textarea?.focus();
          textarea?.setSelectionRange(cursor, cursor);
        });
      }
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form action={action} className="admin-form">
      {article && <input name="id" type="hidden" value={article.id} />}
      <label>Titular<input defaultValue={article?.title ?? ""} maxLength={180} minLength={5} name="title" required /></label>
      <label>Slug <small>{article ? "Puedes cambiar el enlace" : "Opcional; se genera desde el titular"}</small><input defaultValue={article?.slug ?? ""} maxLength={180} name="slug" placeholder="titular-de-la-noticia" /></label>
      <label>Resumen<textarea defaultValue={article?.summary ?? ""} maxLength={400} minLength={10} name="summary" required rows={3} /></label>

      <fieldset className="image-editor-fieldset">
        <legend>Foto del autor</legend>
        <input name="author_image_url" type="hidden" value={authorImageUrl} />
        <input name="author_image_width" type="hidden" value={authorImageDimensions.width || ""} />
        <input name="author_image_height" type="hidden" value={authorImageDimensions.height || ""} />
        {authorImage && (
          <div className="author-image-preview">
            <Image alt="Foto del autor" fill sizes="80px" src={authorImage.url} />
          </div>
        )}
        <div className="image-editor-actions">
          <label className="image-upload-button">
            {isUploadingAuthor ? "Subiendo…" : authorImageUrl ? "Cambiar foto" : "Subir foto del autor"}
            <input
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              disabled={isUploadingAuthor}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) void handleUpload(file, "author");
                event.currentTarget.value = "";
              }}
              type="file"
            />
          </label>
          {authorImageUrl && (
            <button
              className="image-remove-button"
              onClick={() => {
                setAuthorImage(null);
                setAuthorImageUrl("");
                setAuthorImageDimensions({ width: 0, height: 0 });
              }}
              type="button"
            >
              Quitar foto
            </button>
          )}
          {authorImage && <span className="image-dimensions">{authorImage.width} × {authorImage.height} px</span>}
        </div>
      </fieldset>

      <fieldset className="image-editor-fieldset">
        <legend>Portada de la noticia</legend>
        <input name="image_url" type="hidden" value={coverUrl} />
        <input name="image_width" type="hidden" value={coverDimensions.width || ""} />
        <input name="image_height" type="hidden" value={coverDimensions.height || ""} />
        {cover && <div className="cover-preview" style={{ aspectRatio: `${cover.width} / ${cover.height}` }}><Image alt="Vista previa de portada" fill sizes="(max-width: 560px) 100vw, 560px" src={cover.url} /></div>}
        <div className="image-editor-actions">
          <label className="image-upload-button">{isUploadingCover ? "Subiendo…" : coverUrl ? "Cambiar portada" : "Subir portada"}<input accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={isUploadingCover} onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void handleUpload(file, "cover"); event.currentTarget.value = ""; }} type="file" /></label>
          {coverUrl && <button className="image-remove-button" onClick={() => { setCover(null); setCoverUrl(""); setCoverDimensions({ width: 0, height: 0 }); }} type="button">Quitar portada</button>}
          {cover && <span className="image-dimensions">{cover.width} × {cover.height} px</span>}
        </div>
      </fieldset>

      <label>Noticia <small>Los bloques de foto se pueden mover, editar o eliminar directamente aquí.</small><textarea ref={contentRef} value={content} onChange={(event) => setContent(event.target.value)} maxLength={30000} minLength={20} name="content" required rows={12} /></label>
      <div className="inline-image-tools">
        <label className="image-upload-button">{isUploadingInline ? "Subiendo…" : "Insertar foto en la noticia"}<input accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={isUploadingInline} onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void handleUpload(file, "inline"); event.currentTarget.value = ""; }} type="file" /></label>
        <span>Se insertará donde esté el cursor.</span>
      </div>
      {uploadError && <p className="upload-error" role="alert">{uploadError}</p>}

      <div className="admin-form-row"><label>Sección<select defaultValue={article?.category ?? "Portada"} name="category"><option>Portada</option><option>Foro</option></select></label><label>Firma<input defaultValue={article?.author ?? "La redacción"} maxLength={100} minLength={2} name="author" required /></label></div>
      <label className="checkbox-label"><input defaultChecked={article?.featured ?? false} name="featured" type="checkbox" /> Mostrar como noticia principal</label>
      <button className="auth-submit" type="submit">{article ? "Guardar cambios →" : "Publicar noticia →"}</button>
    </form>
  );
}
