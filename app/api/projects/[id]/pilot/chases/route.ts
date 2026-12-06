import { validateChaseEntry } from "@/lib/adminValidation";
import { resolveToken, tokenFromRequest } from "@/lib/auth";
import { todayIST } from "@/lib/dates";
import { forbidden, json, notFound, readJson, unauthorized } from "@/lib/http";
import { errorCode, getStore } from "@/lib/store";

/** Owner only: record one day's count of client chasing messages. A second entry for the same day replaces the first. */
export async function POST(req: Request, ctx: RouteContext<"/api/projects/[id]/pilot/chases">): Promise<Response> {
  const store = getStore();
  const body = await readJson(req);
  if (!body) return json({ errors: ["Send JSON"] }, 400);
  const who = await resolveToken(store, tokenFromRequest(req, body.token));
  if (!who) return unauthorized();
  if (who.role !== "owner") return forbidden();
  const { id } = await ctx.params;
  const project = await store.getProject(id);
  if (!project) return notFound();
  if (!project.pilot) return json({ errors: ["Set up the pilot for this project first."] }, 409);
  const v = validateChaseEntry(body, todayIST());
  if (!v.ok) return json({ errors: v.errors }, 400);
  try {
    const p = await store.updateProject(id, (proj) => {
      if (!proj.pilot) return;
      proj.pilot.chaseLog = [...proj.pilot.chaseLog.filter((e) => e.date !== v.value.date), v.value].sort((a, b) => a.date.localeCompare(b.date));
    });
    return json({ entries: p.pilot?.chaseLog.length ?? 0 }, 201);
  } catch (e) {
    if (errorCode(e) === "NOT_FOUND") return notFound();
    throw e;
  }
}
