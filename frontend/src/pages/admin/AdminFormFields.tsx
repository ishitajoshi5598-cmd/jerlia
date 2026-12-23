import { useState, type ChangeEvent } from "react";
import { adminUploadImage, adminUploadVideo } from "../../lib/adminApi";
import { ResponsiveImage } from "../../components/ResponsiveImage";

export const labelClass = "block text-sm text-ink-900";
export const inputClass =
  "mt-2 w-full min-w-0 border border-line bg-ivory-50 px-3 py-2 text-sm text-ink-900";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 15 * 1024 * 1024;

export type FieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  multiline?: boolean;
  rows?: number;
  helperText?: string;
  placeholder?: string;
};

export function Field({
  id,
  label,
  value,
  onChange,
  maxLength,
  multiline = false,
  rows = 4,
  helperText,
  placeholder,
}: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          className={inputClass}
        />
      ) : (
        <input
          id={id}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={maxLength}
          placeholder={placeholder}
          className={inputClass}
        />
      )}
      {helperText && <p className="mt-1.5 text-xs text-ink-500">{helperText}</p>}
    </div>
  );
}

export type ImageUploadFieldProps = {
  id: string;
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  csrfToken: string | null;
  helperText?: string;
  emptyText?: string;
};

export function ImageUploadField({
  id,
  label,
  value,
  onChange,
  csrfToken,
  helperText,
  emptyText,
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !csrfToken) return;
    setError(null);
    if (file.type && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Image must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await adminUploadImage(file, csrfToken);
      onChange(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload image.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {value ? (
        <div className="mt-2 flex flex-wrap items-start gap-3">
          <ResponsiveImage
            src={value}
            alt=""
            width={128}
            height={96}
            sizes="128px"
            className="h-24 w-32 border border-line bg-ivory-50 object-cover"
          />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex min-h-[44px] items-center border border-line bg-paper px-4 text-xs uppercase tracking-wideish text-ink-900 hover:border-ink-900"
          >
            Remove
          </button>
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink-500">
          {emptyText ?? "No image uploaded - the built-in placeholder will be used."}
        </p>
      )}
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => void handleFile(event)}
        disabled={uploading || !csrfToken}
        className="mt-3 block w-full text-sm text-ink-700 file:mr-4 file:min-h-[44px] file:border file:border-line file:bg-ivory-50 file:px-4 file:text-ink-900"
      />
      <p className="mt-1.5 text-xs text-ink-500">
        {helperText ?? "JPG, PNG or WebP only, up to 5 MB. File contents are verified on the server."}
      </p>
      {uploading && (
        <p className="mt-2 text-sm text-ink-700" role="status">
          Uploading...
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export type VideoUploadFieldProps = {
  id: string;
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  csrfToken: string | null;
};

export function VideoUploadField({ id, label, value, onChange, csrfToken }: VideoUploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !csrfToken) return;
    setError(null);
    if (!file.name.toLowerCase().endsWith(".mp4") && file.type !== "video/mp4") {
      setError("Choose an MP4 video.");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setError("Video must be 15 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await adminUploadVideo(file, csrfToken);
      onChange(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload video.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {value ? (
        <div className="mt-2 space-y-3">
          <video
            src={value}
            controls
            muted
            playsInline
            preload="metadata"
            className="w-full max-w-md border border-line bg-sapphire-deep"
          />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex min-h-[44px] items-center border border-line bg-paper px-4 text-xs uppercase tracking-wideish text-ink-900 hover:border-ink-900"
          >
            Remove video
          </button>
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink-500">
          No video uploaded - the slide image is shown instead.
        </p>
      )}
      <input
        id={id}
        type="file"
        accept="video/mp4,.mp4"
        onChange={(event) => void handleFile(event)}
        disabled={uploading || !csrfToken}
        className="mt-3 block w-full text-sm text-ink-700 file:mr-4 file:min-h-[44px] file:border file:border-line file:bg-ivory-50 file:px-4 file:text-ink-900"
      />
      <p className="mt-1.5 text-xs text-ink-500">
        MP4 only, up to 15 MB. Plays muted on a loop without sound controls; a poster image is
        required and is used for visitors who prefer reduced motion.
      </p>
      {uploading && (
        <p className="mt-2 text-sm text-ink-700" role="status">
          Uploading...
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
