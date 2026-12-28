import { useRef, useState } from "react";
import { useAdminAuth } from "../../lib/adminAuth";
import { fulfillmentStatusLabel } from "../../lib/fulfillment";
import {
  addOrderPhoto,
  orderPhotoUrl,
  removeOrderPhoto,
  type OrderPhoto,
} from "../../lib/workshopApi";

const MAX_PHOTOS = 12;
const MAX_BYTES = 10 * 1024 * 1024;

type Props = {
  orderNumber: string;
  photos: OrderPhoto[];
  canAdd: boolean;
  onChanged: () => void;
};

/** Photos of the piece being made. The customer sees them on their tracking page. */
export function AdminOrderPhotos({ orderNumber, photos, canAdd, onChanged }: Props) {
  const { csrfToken } = useAdminAuth();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement | null>(null);

  async function run(action: (token: string) => Promise<unknown>, failed: string) {
    if (!csrfToken || busy) return;
    setBusy(true);
    setError(null);
    try {
      await action(csrfToken);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : failed);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError("Photo must be 10 MB or smaller");
      return;
    }
    void run(async (token) => {
      await addOrderPhoto(orderNumber, file, caption, token);
      setFile(null);
      setCaption("");
      if (input.current) input.current.value = "";
    }, "The photo could not be saved.");
  }

  function remove(photo: OrderPhoto) {
    if (!window.confirm("Delete this photo? The customer will no longer see it.")) return;
    void run(
      (token) => removeOrderPhoto(orderNumber, photo.id, token),
      "The photo could not be deleted.",
    );
  }

  return (
    <section
      className="mt-6 border border-line bg-paper p-5 md:p-6"
      aria-labelledby="bench-photos-heading"
      aria-busy={busy}
    >
      <h2 id="bench-photos-heading" className="font-serif text-2xl text-midnight">
        Bench photos
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-stone">
        The customer sees these on their private tracking page. Location data is removed. Check that
        no other customer's name or papers are in the picture.
      </p>

      {photos.length > 0 ? (
        <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo) => (
            <li key={photo.id}>
              <a
                href={orderPhotoUrl(orderNumber, photo.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="block aspect-square overflow-hidden bg-mist"
              >
                <img
                  src={orderPhotoUrl(orderNumber, photo.id)}
                  alt={photo.caption ?? "Bench photo"}
                  width={photo.width}
                  height={photo.height}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </a>
              <p className="mt-2 break-words text-sm leading-5 text-midnight">{photo.caption}</p>
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <span className="text-xs text-stone">{fulfillmentStatusLabel(photo.stage)}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(photo)}
                  className="min-h-[44px] text-xs text-danger underline underline-offset-4 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {canAdd && photos.length < MAX_PHOTOS ? (
        <form
          onSubmit={submit}
          className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          <div>
            <label htmlFor="bench-photo" className="label">
              Photo (JPG, PNG or WebP)
            </label>
            <input
              ref={input}
              id="bench-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="input-base mt-1.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="bench-caption" className="label">
              Words for the customer (optional)
            </label>
            <input
              id="bench-caption"
              type="text"
              maxLength={140}
              value={caption}
              disabled={busy}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="Your stone, just set"
              className="input-base mt-1.5"
            />
          </div>
          <button type="submit" disabled={!file || busy} className="btn-primary">
            {busy ? "Saving…" : "Add photo"}
          </button>
        </form>
      ) : (
        <p className="mt-5 text-sm text-stone">
          {canAdd
            ? `This order has ${MAX_PHOTOS} photos, which is the most it can hold.`
            : "Photos can be added while an order is paid and open."}
        </p>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}
