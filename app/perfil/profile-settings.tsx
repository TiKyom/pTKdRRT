"use client";

import Image from "next/image";
import { updateProfile, updateProfileImage } from "@/app/actions/profile";
import type { ReaderProfile } from "@/lib/database.types";

export function ProfileSettings({ profile }: { profile: ReaderProfile }) {
  return (
    <div className="profile-settings-grid">
      <form action={updateProfileImage} className="profile-avatar-editor">
        {profile.avatar_url ? (
          <div className="profile-avatar-large">
            <Image alt={profile.display_name ?? "Perfil"} fill sizes="120px" src={profile.avatar_url} />
          </div>
        ) : (
          <div className="profile-avatar-large initials">{(profile.display_name ?? "Lector").slice(0, 2).toUpperCase()}</div>
        )}
        <label className="profile-upload-button">
          Cambiar foto
          <input accept="image/jpeg,image/png,image/webp,image/gif,image/avif" name="image" type="file" required />
        </label>
        <button type="submit">Guardar foto</button>
      </form>

      <form action={updateProfile} className="profile-edit-form">
        <label>Nombre público<input defaultValue={profile.display_name ?? ""} maxLength={80} minLength={2} name="display_name" required /></label>
        <label>Usuario público<input defaultValue={profile.handle ?? ""} maxLength={30} minLength={3} name="handle" pattern="[a-zA-Z0-9_]{3,30}" required /><small>Sin arroba. Solo letras, números y guion bajo.</small></label>
        <label>Biografía<textarea defaultValue={profile.bio ?? ""} maxLength={300} name="bio" rows={4} /></label>
        <label>Nueva contraseña<input autoComplete="new-password" minLength={10} name="password" placeholder="Dejar vacío para no cambiar" type="password" /></label>
        <button type="submit">Guardar cambios</button>
      </form>
    </div>
  );
}
