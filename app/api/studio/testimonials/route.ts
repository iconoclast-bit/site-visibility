import { MAX_TESTIMONIALS, newId, validateTestimonial } from "@/lib/adminValidation";
import { resolveToken, tokenFromRequest } from "@/lib/auth";
import { forbidden, json, readJson, unauthorized } from "@/lib/http";
import { getStore } from "@/lib/store";
import type { Testimonial } from "@/lib/types";

/** Owner only: add a client quote. Only for projects with showcase consent; shown anonymised. */
export async function POST(req: Request): Promise<Response> {
  const store = getStore();
  const body = await readJson(req);
  if (!body) return json({ errors: ["Send JSON"] }, 400);
  const who = await resolveToken(store, tokenFromRequest(req, body.token));
  if (!who) return unauthorized();
  if (who.role !== "owner") return forbidden();
  const checked = validateTestimonial(body, await store.listProjects());
  if (!checked.ok) return json({ errors: checked.errors }, 400);
  if (((await store.getStudio()).testimonials ?? []).length >= MAX_TESTIMONIALS) return json({ errors: [`At most ${MAX_TESTIMONIALS} quotes. Remove an old one first.`] }, 409);
  const t: Testimonial = { id: newId("t-"), ...checked.value, createdAt: new Date().toISOString() };
  await store.updateStudio((s) => {
    s.testimonials = [...(s.testimonials ?? []), t];
  });
  return json({ testimonial: t }, 201);
}
