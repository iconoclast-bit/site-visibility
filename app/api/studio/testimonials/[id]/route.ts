import { resolveToken, tokenFromRequest } from "@/lib/auth";
import { forbidden, json, notFound, readJson, unauthorized } from "@/lib/http";
import { getStore } from "@/lib/store";

/** Owner only: remove a quote. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/studio/testimonials/[id]">): Promise<Response> {
  const store = getStore();
  const body = await readJson(req);
  if (!body) return json({ errors: ["Send JSON"] }, 400);
  const who = await resolveToken(store, tokenFromRequest(req, body.token));
  if (!who) return unauthorized();
  if (who.role !== "owner") return forbidden();
  const { id } = await ctx.params;
  let found = false;
  await store.updateStudio((s) => {
    const before = (s.testimonials ?? []).length;
    s.testimonials = (s.testimonials ?? []).filter((t) => t.id !== id);
    found = s.testimonials.length < before;
  });
  return found ? json({ id, deleted: true }) : notFound();
}
