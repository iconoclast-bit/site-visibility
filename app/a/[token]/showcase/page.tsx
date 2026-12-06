import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { OffersAdmin, TestimonialsAdmin } from "@/components/ShowcaseAdmin";
import { Loading, TopBar } from "@/components/ui";
import { resolveToken } from "@/lib/auth";
import { isOfferInterest, OFFER_INTEREST_PREFIX, OFFER_KIND_LABEL, offerPhotoUrl } from "@/lib/showcase";
import { getStore } from "@/lib/store";

export const metadata = { title: "Studio showcase" };

export default function Page({ params }: PageProps<"/a/[token]/showcase">) {
  return (
    <Suspense fallback={<Loading />}>
      <Showcase params={params} />
    </Suspense>
  );
}

async function Showcase({ params }: Pick<PageProps<"/a/[token]/showcase">, "params">) {
  const { token } = await params;
  await connection();
  const store = getStore();
  const who = await resolveToken(store, token);
  if (who?.role !== "owner") notFound();
  const [studio, projects, interests] = await Promise.all([store.getStudio(), store.listProjects(), store.listInterests()]);

  const leads = new Map<string, number>();
  for (const i of interests) if (isOfferInterest(i.showcaseId)) leads.set(i.showcaseId.slice(OFFER_INTEREST_PREFIX.length), (leads.get(i.showcaseId.slice(OFFER_INTEREST_PREFIX.length)) ?? 0) + 1);
  const offers = (studio.offers ?? []).map((o) => ({
    id: o.id, kind: o.kind, kindLabel: OFFER_KIND_LABEL[o.kind], title: o.title, blurb: o.blurb, price: o.price ?? "",
    photoUrl: o.photo ? offerPhotoUrl(o.id, token) : null, active: o.active, leads: leads.get(o.id) ?? 0,
  }));
  const byId = new Map(projects.map((p) => [p.id, p]));
  const testimonials = [...(studio.testimonials ?? [])].reverse().map((t) => {
    const p = byId.get(t.projectId);
    return { id: t.id, project: p ? `${p.clientName} (${p.name})` : "A deleted project", quote: t.quote, consent: Boolean(p?.showcase) };
  });

  return (
    <main className="wrap stack" data-testid="showcase-admin">
      <TopBar title={studio.name} role="Owner" />
      <Link href={`/a/${token}`} className="backlink">← All projects</Link>
      <div>
        <h1 style={{ margin: 0 }}>Studio showcase</h1>
        <p className="muted">What every client sees below their own progress: your collection, AMC plans and client quotes. Other clients&apos; homes reach the page only with their showcase consent and only the photos you pick when approving updates.</p>
      </div>
      <OffersAdmin token={token} offers={offers} />
      <TestimonialsAdmin token={token} testimonials={testimonials} projects={projects.filter((p) => p.showcase).map((p) => ({ id: p.id, name: `${p.clientName} (${p.name})` }))} />
    </main>
  );
}
