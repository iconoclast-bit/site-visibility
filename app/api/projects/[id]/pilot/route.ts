import { validatePilotSetup } from "@/lib/adminValidation";
import { resolveToken, tokenFromRequest } from "@/lib/auth";
import { forbidden, json, notFound, readJson, unauthorized } from "@/lib/http";
import { errorCode, getStore } from "@/lib/store";

/** Owner only: set or change the pilot window and baseline (`pilot: null` removes it). The chasing log is kept on edits. */
export async function PUT(req: Request, ctx: RouteContext<"/api/projects/[id]/pilot">): Promise<Response> {
  const store = getStore();
  const body = await readJson(req);
  if (!body) return json({ errors: ["Send JSON"] }, 400);
  const who = await resolveToken(store, tokenFromRequest(req, body.token));
  if (!who) return unauthorized();
  if (who.role !== "owner") return forbidden();
  const { id } = await ctx.params;
  let setup = null;
  if (body.pilot !== null) {
    const v = validatePilotSetup(body.pilot);
    if (!v.ok) return json({ errors: v.errors }, 400);
    setup = v.value;
  }
  try {
    const p = await store.updateProject(id, (proj) => {
      proj.pilot = setup ? { ...setup, chaseLog: proj.pilot?.chaseLog ?? [] } : undefined;
    });
    return json({ pilot: p.pilot ?? null });
  } catch (e) {
    if (errorCode(e) === "NOT_FOUND") return notFound();
    throw e;
  }
}
