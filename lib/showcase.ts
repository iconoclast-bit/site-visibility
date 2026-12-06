/**
 * The studio's "sales" surfaces on the client page: the collection (furniture, decor,
 * services), AMC plans, testimonials and community numbers.
 *
 * Privacy rules (same spirit as lib/feed.ts):
 *  - Offers are the studio's own content: shown to every client, only while active.
 *  - Testimonials come from another client: shown only while THAT project has showcase consent,
 *    never the viewer's own, and carry only the generic home label (no name, no project id).
 *  - Community numbers are counts across all projects. They never name or locate anyone.
 */
import { homeLabel } from "./feed";
import { completionDate } from "./schedule";
import type { Checkin, Interest, OfferKind, Project, Studio } from "./types";

/** Interests on offers share the interests table; their key is prefixed so it never collides with a photo handle. */
export const OFFER_INTEREST_PREFIX = "offer:";
export const offerInterestKey = (offerId: string) => `${OFFER_INTEREST_PREFIX}${offerId}`;
export const isOfferInterest = (key: string) => key.startsWith(OFFER_INTEREST_PREFIX);

export const OFFER_KIND_LABEL: Record<OfferKind, string> = { furniture: "Furniture", decor: "Decor", service: "Services", amc: "AMC plan" };

export interface ClientOffer {
  id: string;
  kind: OfferKind;
  kindLabel: string;
  title: string;
  blurb: string;
  price: string | null;
  photoUrl: string | null;
  askHref: string; // WhatsApp to the studio, naming the item
}
export interface ClientTestimonial { id: string; quote: string; label: string }
export interface Community { homesInProgress: number; homesDelivered: number; homesWithAmc: number }

export interface StudioShowcase {
  collection: ClientOffer[]; // furniture, decor, services
  amcPlans: ClientOffer[];
  testimonials: ClientTestimonial[];
  community: Community;
  interestedOffers: string[]; // offer ids this client already asked about
  referHref: string; // WhatsApp share text that recommends the studio (no link to the client's own page)
}

export const offerPhotoUrl = (offerId: string, token: string) => `/api/offers/${offerId}?t=${encodeURIComponent(token)}`;

const wa = (phone: string | undefined, text: string) => `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;

export function buildStudioShowcase(input: {
  viewer: Project;
  studio: Studio;
  projects: Project[];
  checkins: Checkin[];
  interests: Interest[];
}): StudioShowcase {
  const { viewer, studio, projects, checkins, interests } = input;
  const first = viewer.clientName.trim().split(/\s+/)[0] || "there";
  const offers: ClientOffer[] = (studio.offers ?? [])
    .filter((o) => o.active)
    .map((o) => ({
      id: o.id,
      kind: o.kind,
      kindLabel: OFFER_KIND_LABEL[o.kind],
      title: o.title,
      blurb: o.blurb,
      price: o.price ?? null,
      photoUrl: o.photo ? offerPhotoUrl(o.id, viewer.clientToken) : null,
      askHref: wa(studio.phone, `Hi, this is ${first} (${viewer.name}). I'm interested in "${o.title}". Could you share details?`),
    }));

  const byId = new Map(projects.map((p) => [p.id, p]));
  const testimonials: ClientTestimonial[] = (studio.testimonials ?? [])
    .filter((t) => {
      const p = byId.get(t.projectId);
      return p && p.showcase && p.id !== viewer.id;
    })
    .slice()
    .reverse()
    .map((t) => ({ id: t.id, quote: t.quote, label: homeLabel(byId.get(t.projectId)!) }));

  let homesInProgress = 0;
  let homesDelivered = 0;
  for (const p of projects) {
    const approved = checkins.filter((c) => c.projectId === p.id && c.review === "approved");
    if (completionDate(p.stages, approved)) homesDelivered++;
    else if (approved.length) homesInProgress++;
  }
  const homesWithAmc = projects.filter((p) => p.amc).length;

  const offerIds = new Set(offers.map((o) => o.id));
  return {
    collection: offers.filter((o) => o.kind !== "amc"),
    amcPlans: offers.filter((o) => o.kind === "amc"),
    testimonials,
    community: { homesInProgress, homesDelivered, homesWithAmc },
    interestedOffers: interests
      .filter((i) => i.projectId === viewer.id && isOfferInterest(i.showcaseId))
      .map((i) => i.showcaseId.slice(OFFER_INTEREST_PREFIX.length))
      .filter((id) => offerIds.has(id)),
    referHref: `https://wa.me/?text=${encodeURIComponent(`We're doing our home with ${studio.name} and they've been great. You get daily photo updates from site. Worth a call if you're planning interiors${studio.phone ? `: https://wa.me/${studio.phone}` : "."}`)}`,
  };
}
