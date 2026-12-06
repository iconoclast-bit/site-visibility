import { MAX_OFFERS, newId, validateOffer } from "@/lib/adminValidation";
import { resolveToken, tokenFromRequest } from "@/lib/auth";
import { forbidden, json, unauthorized } from "@/lib/http";
import { EXT, sniffImage, stripMetadata } from "@/lib/photos";
import { getStore } from "@/lib/store";
import type { StudioOffer } from "@/lib/types";

const MAX_OFFER_PHOTO = 4 * 1024 * 1024;

/** Owner only: add an item to the studio collection (multipart: token, kind, title, blurb, price, photo?). */
export async function POST(req: Request): Promise<Response> {
  const store = getStore();
  if (Number(req.headers.get("content-length") ?? 0) > MAX_OFFER_PHOTO + 64 * 1024) return json({ errors: ["Upload is too large"] }, 413);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ errors: ["Send the item as multipart form data"] }, 400);
  }
  const fields: Record<string, unknown> = {};
  for (const k of ["token", "kind", "title", "blurb", "price"]) {
    const v = form.get(k);
    if (typeof v === "string") fields[k] = v;
  }
  const who = await resolveToken(store, tokenFromRequest(req, fields.token));
  if (!who) return unauthorized();
  if (who.role !== "owner") return forbidden();

  const checked = validateOffer(fields);
  if (!checked.ok) return json({ errors: checked.errors }, 400);
  if (((await store.getStudio()).offers ?? []).length >= MAX_OFFERS) return json({ errors: [`At most ${MAX_OFFERS} items. Remove an old one first.`] }, 409);

  const id = newId("o-");
  let photo: string | undefined;
  const file = form.get("photo");
  if (file && typeof file !== "string" && file.size > 0) {
    if (file.size > MAX_OFFER_PHOTO) return json({ errors: ["Photo is too large (max 4 MB)"] }, 413);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = sniffImage(bytes);
    if (!kind) return json({ errors: ["Only JPEG, PNG or WebP photos are accepted"] }, 400);
    photo = `${id}.${EXT[kind]}`;
    await store.saveStudioPhoto(photo, stripMetadata(bytes, kind));
  }
  const offer: StudioOffer = { id, ...checked.value, photo, active: true, createdAt: new Date().toISOString() };
  await store.updateStudio((s) => {
    s.offers = [...(s.offers ?? []), offer];
  });
  return json({ offer }, 201);
}
