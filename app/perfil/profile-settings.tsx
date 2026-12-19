"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { updateProfile, updateProfileBanner, updateProfileImage } from "@/app/actions/profile";
import type { ReaderProfile } from "@/lib/database.types";

export function ProfileSettings({ profile }: { profile: ReaderProfile }) {
  const [imageError, setImageError] = useState("");
  const [cropOpen, setCropOpen] = useState(false);
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceName, setSourceName] = useState("foto-perfil");
  const [sourceSize, setSourceSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [stageSize, setStageSize] = useState(360);
  const [bannerDimensions, setBannerDimensions] = useState({ width: 0, height: 0 });
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!cropOpen || !stageRef.current) return;
    const observer = new ResizeObserver(([entry]) => {
      setStageSize(entry.contentRect.width);
    });
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, [cropOpen]);
  const stageRef = useRef<HTMLDivElement>(null);

  async function openCropper(file: File | undefined) {
    setImageError("");
    if (!file) return;

    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > 12000 || bitmap.height > 12000) {
        setImageError("La imagen no puede superar 12.000 px por lado.");
        bitmap.close();
        return;
      }
      setSourceSize({ width: bitmap.width, height: bitmap.height });
      setSourceName(file.name.replace(/\.[^.]+$/, "") || "foto-perfil");
      setSourceUrl(URL.createObjectURL(file));
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setCropOpen(true);
      bitmap.close();
    } catch {
      setImageError("No se pudo leer la resolución de la imagen.");
    }
  }

  function closeCropper() {
    setCropOpen(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    setSourceUrl("");
  }

  async function readBannerDimensions(file: File | undefined) {
    setBannerDimensions({ width: 0, height: 0 });
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > 12000 || bitmap.height > 12000) {
        setImageError("El banner no puede superar 12.000 px por lado.");
      } else {
        setBannerDimensions({ width: bitmap.width, height: bitmap.height });
      }
      bitmap.close();
    } catch {
      setImageError("No se pudo leer el banner.");
    }
  }

  function clampPan(nextX: number, nextY: number, nextZoom = zoom) {
    const baseScale = Math.max(
      stageSize / sourceSize.width,
      stageSize / sourceSize.height,
    );
    const scaledWidth = sourceSize.width * baseScale * nextZoom;
    const scaledHeight = sourceSize.height * baseScale * nextZoom;
    const maxX = Math.max(0, (scaledWidth - stageSize) / 2);
    const maxY = Math.max(0, (scaledHeight - stageSize) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragStart({ x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y });
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragStart) return;
    setPan(clampPan(
      dragStart.panX + event.clientX - dragStart.x,
      dragStart.panY + event.clientY - dragStart.y,
    ));
  }

  function handlePointerUp() {
    setDragStart(null);
  }

  async function applyCrop() {
    if (!sourceUrl || !stageRef.current) return;
    setIsApplying(true);

    try {
      const image = new window.Image();
      image.src = sourceUrl;
      await image.decode();

      const cropSize = stageSize;
      const baseScale = Math.max(
        cropSize / image.naturalWidth,
        cropSize / image.naturalHeight,
      );
      const renderedScale = baseScale * zoom;
      const renderedWidth = image.naturalWidth * renderedScale;
      const renderedHeight = image.naturalHeight * renderedScale;
      const left = (cropSize - renderedWidth) / 2 + pan.x;
      const top = (cropSize - renderedHeight) / 2 + pan.y;
      const sourceLeft = -left / renderedScale;
      const sourceTop = -top / renderedScale;
      const sourceWidth = cropSize / renderedScale;
      const sourceHeight = cropSize / renderedScale;

      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 800;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo preparar la imagen.");
      context.drawImage(
        image,
        sourceLeft,
        sourceTop,
        sourceWidth,
        sourceHeight,
        0,
        0,
        800,
        800,
      );

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => result ? resolve(result) : reject(new Error("No se pudo crear la imagen.")),
          "image/jpeg",
          0.92,
        );
      });
      const croppedFile = new File([blob], `${sourceName}-perfil.jpg`, {
        type: "image/jpeg",
      });
      const transfer = new DataTransfer();
      transfer.items.add(croppedFile);
      if (fileInputRef.current) fileInputRef.current.files = transfer.files;

      setIsApplying(false);
      closeCropper();
      requestAnimationFrame(() => formRef.current?.requestSubmit());
    } catch {
      setIsApplying(false);
      setImageError("No se pudo preparar la foto.");
    }
  }

  return (
    <div className="profile-settings-grid">
      <form ref={formRef} action={updateProfileImage} className="profile-avatar-editor">
        <input name="image_width" type="hidden" value="800" />
        <input name="image_height" type="hidden" value="800" />
        {profile.avatar_url ? (
          <div className="profile-avatar-large">
            <Image alt={profile.display_name ?? "Perfil"} fill sizes="120px" src={profile.avatar_url} />
          </div>
        ) : (
          <div className="profile-avatar-large initials">{(profile.display_name ?? "Lector").slice(0, 2).toUpperCase()}</div>
        )}
        <label className="profile-upload-button">
          Cambiar foto
          <input
            ref={fileInputRef}
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            name="image"
            onChange={(event) => void openCropper(event.currentTarget.files?.[0])}
            type="file"
            required
          />
        </label>
        {imageError && <p className="profile-notice error" role="alert">{imageError}</p>}
      </form>

      <form action={updateProfileBanner} className="profile-banner-editor">
        <input name="banner_width" type="hidden" value={bannerDimensions.width || ""} />
        <input name="banner_height" type="hidden" value={bannerDimensions.height || ""} />
        {profile.banner_url && (
          <div className="profile-banner-preview">
            <Image alt="Vista previa del banner" fill sizes="260px" src={profile.banner_url} />
          </div>
        )}
        <label className="profile-upload-button">
          Cambiar banner
          <input
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            name="image"
            onChange={(event) => void readBannerDimensions(event.currentTarget.files?.[0])}
            type="file"
            required
          />
        </label>
        <button type="submit">Guardar banner</button>
      </form>

      <form action={updateProfile} className="profile-edit-form">
        <label>Nombre público<input defaultValue={profile.display_name ?? ""} maxLength={80} minLength={2} name="display_name" required /></label>
        <label>Usuario público<input defaultValue={profile.handle ?? ""} maxLength={30} minLength={3} name="handle" pattern="[a-zA-Z0-9_]{3,30}" required /><small>Sin arroba. Solo letras, números y guion bajo.</small></label>
        <label>Biografía<textarea defaultValue={profile.bio ?? ""} maxLength={300} name="bio" rows={4} /></label>
        <label>Nueva contraseña<input autoComplete="new-password" minLength={10} name="password" placeholder="Dejar vacío para no cambiar" type="password" /></label>
        <button type="submit">Guardar cambios</button>
      </form>
      {cropOpen && (
        <div className="profile-crop-backdrop" role="dialog" aria-modal="true" aria-label="Editar foto de perfil">
          <div className="profile-crop-dialog">
            <header className="profile-crop-header">
              <button className="profile-crop-back" type="button" onClick={closeCropper} aria-label="Cancelar">‹</button>
              <h2>Editar foto de perfil</h2>
            </header>
            <div className="profile-crop-body">
              <div
                ref={stageRef}
                className="profile-crop-stage"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                {sourceUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt=""
                    draggable={false}
                    src={sourceUrl}
                    style={{
                      width: sourceSize.width * Math.max(stageSize / sourceSize.width, stageSize / sourceSize.height) * zoom,
                      height: sourceSize.height * Math.max(stageSize / sourceSize.width, stageSize / sourceSize.height) * zoom,
                      left: `calc(50% + ${pan.x}px)`,
                      top: `calc(50% + ${pan.y}px)`,
                    }}
                  />
                )}
                <span className="profile-crop-mask" aria-hidden="true" />
              </div>
              <div className="profile-crop-controls">
                <button type="button" aria-label="Alejar" onClick={() => {
                  const nextZoom = Math.max(1, zoom - 0.15);
                  setZoom(nextZoom);
                  setPan(clampPan(pan.x, pan.y, nextZoom));
                }}>−</button>
                <input
                  aria-label="Zoom"
                  max="3.5"
                  min="1"
                  onChange={(event) => {
                    const nextZoom = Number(event.currentTarget.value);
                    setZoom(nextZoom);
                    setPan(clampPan(pan.x, pan.y, nextZoom));
                  }}
                  step="0.05"
                  type="range"
                  value={zoom}
                />
                <button type="button" aria-label="Acercar" onClick={() => {
                  const nextZoom = Math.min(3.5, zoom + 0.15);
                  setZoom(nextZoom);
                  setPan(clampPan(pan.x, pan.y, nextZoom));
                }}>+</button>
              </div>
            </div>
            <footer className="profile-crop-footer">
              <button type="button" onClick={closeCropper}>Cancelar</button>
              <button className="apply" type="button" disabled={isApplying} onClick={() => void applyCrop()}>{isApplying ? "Aplicando…" : "Aplicar"}</button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
