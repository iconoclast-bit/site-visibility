import { resolveToken, tokenFromRequest } from "@/lib/auth";
import { forbidden, json, notFound, readJson, unauthorized } from "@/lib/http";
import { errorCode, getStore } from "@/lib/store";

/** Owner only: remove a supervisor (their link stops working). Refused while they still run a project. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/supervisors/[id]">): Promise<Response> {
  const store = getStore();
  const body = await readJson(req);
  if (!body) return json({ errors: ["Send JSON"] }, 400);
  const who = await resolveToken(store, tokenFromRequest(req, body.token));
  if (!who) return unauthorized();
  if (who.role !== "owner") return forbidden();
  const { id } = await ctx.params;
  try {
    await store.deleteSupervisor(id);
    return json({ id, deleted: true });
  } catch (e) {
    const code = errorCode(e);
    if (code === "NOT_FOUND") return notFound();
    if (code === "CONFLICT") return json({ errors: ["This supervisor still has projects. Delete or finish those first."] }, 409);
    throw e;
  }
}
