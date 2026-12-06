import { resolveToken, tokenFromRequest } from "@/lib/auth";
import { forbidden, json, notFound, readJson, unauthorized } from "@/lib/http";
import { getStore } from "@/lib/store";

async function owner(req: Request) {
  const store = getStore();
  const body = await readJson(req);
  if (!body) return { error: json({ errors: ["Send JSON"] }, 400) };
  const who = await resolveToken(store, tokenFromRequest(req, body.token));
  if (!who) return { error: unauthorized() };
  if (who.role !== "owner") return { error: forbidden() };
  return { store, body };
}

/** Owner only: show or hide an item ({ active }). Hidden items vanish from every client page at once. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/studio/offers/[id]">): Promise<Response> {
  const r = await owner(req);
  if (r.error) return r.error;
  if (typeof r.body.active !== "boolean") return json({ errors: ["Send { active: true | false }"] }, 400);
  const { id } = await ctx.params;
  let found = false;
  await r.store.updateStudio((s) => {
    const o = (s.offers ?? []).find((x) => x.id === id);
    if (o) { o.active = r.body.active as boolean; found = true; }
  });
  return found ? json({ id, active: r.body.active }) : notFound();
}

/** Owner only: remove an item and its photo. Leads already recorded for it are kept. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/studio/offers/[id]">): Promise<Response> {
  const r = await owner(req);
  if (r.error) return r.error;
  const { id } = await ctx.params;
  let photo: string | undefined;
  let found = false;
  await r.store.updateStudio((s) => {
    const o = (s.offers ?? []).find((x) => x.id === id);
    if (!o) return;
    found = true;
    photo = o.photo;
    s.offers = (s.offers ?? []).filter((x) => x.id !== id);
  });
  if (!found) return notFound();
  if (photo) await r.store.deleteStudioPhoto(photo);
  return json({ id, deleted: true });
}
