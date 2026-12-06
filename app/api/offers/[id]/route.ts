import { resolveToken } from "@/lib/auth";
import { MIME } from "@/lib/photos";
import { getStore } from "@/lib/store";
import { STUDIO_PHOTOS } from "@/lib/store/types";

const gone = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });

/**
 * Photo of a studio collection item. Owner: any item. Client: only ACTIVE items.
 * Supervisors and bad tokens get a plain 404. Studio content only: no client data here.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/offers/[id]">): Promise<Response> {
  const store = getStore();
  const { id } = await ctx.params;
  const who = await resolveToken(store, new URL(req.url).searchParams.get("t"));
  if (!who || who.role === "supervisor") return gone();
  const offer = ((await store.getStudio()).offers ?? []).find((o) => o.id === id);
  if (!offer || !offer.photo || (who.role === "client" && !offer.active)) return gone();
  const bytes = await store.readPhoto(STUDIO_PHOTOS, offer.photo);
  const ext = offer.photo.split(".").pop()?.toLowerCase() ?? "";
  const type = MIME[ext];
  if (!bytes || !type) return gone();
  const headers: Record<string, string> = {
    "content-type": type,
    "cache-control": "private, max-age=300",
    "x-content-type-options": "nosniff",
    "x-robots-tag": "noindex",
  };
  if (ext === "svg") headers["content-security-policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  return new Response(bytes as BodyInit, { status: 200, headers });
}
