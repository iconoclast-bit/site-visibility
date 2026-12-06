import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Fraunces } from "next/font/google";
import { Suspense } from "react";
import { HomesLikeYours } from "@/components/HomesLikeYours";
import { Journey } from "@/components/Journey";
import { PhotoGallery } from "@/components/PhotoGallery";
import { PhotoGrid } from "@/components/PhotoGrid";
import { ProgressRing } from "@/components/ProgressRing";
import { OfferCard, StudioCollection } from "@/components/StudioCollection";
import { Timeline } from "@/components/Timeline";
import { Loading, ProgressBar } from "@/components/ui";
import { resolveToken } from "@/lib/auth";
import { buildClientView } from "@/lib/clientView";
import { todayIST } from "@/lib/dates";
import { getStore } from "@/lib/store";

export const metadata = { title: "Your project" };

// Display serif for the client page only. next/font self-hosts it at build time: the browser never calls Google.
const display = Fraunces({ subsets: ["latin"], display: "swap", variable: "--font-display", weight: ["400", "600"] });

export default function Page({ params }: PageProps<"/c/[token]">) {
  return (
    <Suspense fallback={<Loading />}>
      <ClientPage params={params} />
    </Suspense>
  );
}

async function ClientPage({ params }: Pick<PageProps<"/c/[token]">, "params">) {
  const { token } = await params;
  await connection();
  const store = getStore();
  const who = await resolveToken(store, token);
  if (who?.role !== "client") notFound();
  const [studio, projects, checkins, interests] = await Promise.all([store.getStudio(), store.listProjects(), store.listCheckins(), store.listInterests()]);
  // Only the client-safe view model crosses this line: approved updates, consented/anonymised feed, no internal fields.
  const v = buildClientView({ project: who.project, studioName: studio.name, studioPhone: studio.phone, studio: { offers: studio.offers, testimonials: studio.testimonials }, projects, checkins, interests, today: todayIST() });
  const sc = v.showcase;
  const showAmcPlans = !v.amc && sc.amcPlans.length > 0;
  const communityStats = sc.community.homesDelivered + sc.community.homesInProgress;
  const hasCommunity = sc.testimonials.length > 0 || communityStats > 1;

  const latest = v.updates[0];
  const photos = v.updates.flatMap((u) => u.photos);
  const hasInspiration = v.feed.length > 0 || v.finished.length > 0;

  return (
    <main className={`cp ${display.variable}`} data-testid="client-page">
      <div className="cp-wrap">
        <header className="cp-top">
          <span className="cp-brand">{v.studioName}</span>
          <span className="cp-private">Private project page</span>
        </header>

        <section className="cp-hero" aria-label="Project summary">
          <p className="cp-eyebrow">Hi {v.clientFirstName}, welcome back</p>
          <h1>{v.projectName}</h1>
          <div className="cp-hero-main">
            <ProgressRing percent={v.percent} />
            <div className="cp-hero-status">
              <span className={`cp-status ${v.headline.tone}`} data-testid="headline">{v.headline.text}</span>
              <p className="cp-hero-sub">{v.stagesDone} of {v.stagesTotal} stages finished</p>
              {v.now.length > 0 && <p className="cp-hero-sub">Now: {v.now.map((n) => n.name).join(", ")}</p>}
            </div>
          </div>
          <dl className="cp-facts">
            <div><dt>{v.complete ? "Handed over" : "Expected handover"}</dt><dd data-testid="expected-handover">{v.hasUpdates ? v.expectedHandover : v.plannedHandover}</dd></div>
            <div><dt>{v.complete ? "Status" : "Days to go"}</dt><dd>{v.complete ? "Complete" : v.hasUpdates && v.daysToHandover !== null ? v.daysToHandover : "–"}</dd></div>
            <div><dt>Last update</dt><dd data-testid="last-update">{v.lastUpdate ?? "Not yet"}</dd></div>
          </dl>
          <p className="cp-hero-foot">Started {v.startedOn} · Originally planned for {v.plannedHandover}</p>
        </section>

        <nav className="cp-nav" aria-label="Sections" data-testid="subnav">
          {hasInspiration && <a href="#inspiration" data-testid="nav-inspiration">Inspiration</a>}
          {sc.collection.length > 0 && <a href="#collection" data-testid="nav-collection">Shop the studio</a>}
          {v.amc && <a href="#amc" data-testid="nav-amc">My AMC</a>}
          {showAmcPlans && <a href="#amc-plans" data-testid="nav-amc-plans">Protect your home</a>}
          {hasCommunity && <a href="#community" data-testid="nav-community">Community</a>}
          <a href="#progress">My progress</a>
          {photos.length > 0 && <a href="#photos">Photos</a>}
          <a href="#diary">Site diary</a>
        </nav>

        {latest && (
          <section className="cp-card cp-latest" aria-labelledby="latest-h" data-testid="latest">
            <div className="cp-card-head">
              <h2 id="latest-h">Latest from site</h2>
              <span className="cp-date">{latest.dateLabel}</span>
            </div>
            <PhotoGrid photos={latest.photos} layout="cover" />
            <div className="cp-msg pre">{latest.message}</div>
            <div className="cp-links">
              <a className="cp-link" href={latest.askHref} target="_blank" rel="noopener noreferrer">Ask about this update</a>
              <a className="cp-link" href="#progress">See full progress ↓</a>
            </div>
          </section>
        )}

        {hasInspiration && (
          <section id="inspiration" className="cp-card cp-anchor" aria-labelledby="insp-h" data-testid="inspiration">
            <p className="cp-kicker">Inspiration</p>
            <h2 id="insp-h">Homes our families are getting done</h2>
            <p className="cp-muted small">Real homes from other families we design for, shared with their permission and without names or addresses. Like a look? Tap the button under it and we will plan something similar for your home.</p>
            <HomesLikeYours finished={v.finished} feed={v.feed} token={token} interested={v.interested} ownType={v.homeType} />
          </section>
        )}

        {sc.collection.length > 0 && (
          <section id="collection" className="cp-card cp-anchor" aria-labelledby="col-h" data-testid="collection">
            <p className="cp-kicker">Shop the studio</p>
            <h2 id="col-h">Pieces and services from {v.studioName}</h2>
            <p className="cp-muted small">Curated by the studio for homes like yours. Tap &ldquo;I&apos;m interested&rdquo; and we will send you details, sizes and options.</p>
            <StudioCollection token={token} offers={sc.collection} interested={sc.interestedOffers} />
          </section>
        )}

        {v.amc && (
          <section id="amc" className="cp-card cp-anchor" aria-labelledby="amc-h" data-testid="amc-card">
            <div className="cp-card-head">
              <h2 id="amc-h">Annual Maintenance Contract</h2>
              <span className={`badge ${v.amc.tone}`} data-testid="amc-status">{v.amc.statusLabel}</span>
            </div>
            <p className="strong" style={{ margin: "0 0 2px" }}>{v.amc.plan}</p>
            {v.amc.validity && <p className="cp-muted small" style={{ margin: 0 }} data-testid="amc-validity">Valid {v.amc.validity}{v.amc.daysLeft !== null ? ` · ${v.amc.daysLeft} ${v.amc.daysLeft === 1 ? "day" : "days"} left` : ""}</p>}
            {v.amc.startsNote && <p className="cp-muted small" style={{ margin: 0 }} data-testid="amc-starts">{v.amc.startsNote}</p>}

            <div style={{ margin: "14px 0 6px" }}>
              <div className="row between small"><span className="strong">Service visits</span><span data-testid="amc-visits">{v.amc.visitsUsed} of {v.amc.visitsIncluded} used</span></div>
              <ProgressBar percent={v.amc.visitsIncluded ? Math.round((v.amc.visitsUsed / v.amc.visitsIncluded) * 100) : 0} label="AMC visits used" />
              {v.amc.nextVisit && <p className="small" style={{ margin: "6px 0 0", color: v.amc.nextVisitOverdue ? "var(--bad)" : undefined }} data-testid="amc-next">{v.amc.nextVisitOverdue ? "Visit due since" : "Next visit due"}: <span className="strong">{v.amc.nextVisit}</span></p>}
            </div>

            {v.amc.coverage.length > 0 && (
              <>
                <h3 className="cp-sub">What is covered</h3>
                <ul className="cp-ticks">{v.amc.coverage.map((c) => <li key={c}>{c}</li>)}</ul>
              </>
            )}
            {v.amc.visitLog.length > 0 && (
              <>
                <h3 className="cp-sub">Visits so far</h3>
                {v.amc.visitLog.map((x) => <div className="update" key={x.date + x.note} data-testid="amc-visit"><div className="when">{x.date}</div><div className="small">{x.note}</div></div>)}
              </>
            )}
            {v.amc.needsRenewal && (
              <div className={`banner ${v.amc.status === "expired" ? "bad" : "warn"}`} style={{ marginTop: 14 }}>
                <p style={{ margin: "0 0 8px" }}>{v.amc.status === "expired" ? "Your AMC has ended." : "Your AMC is ending soon."} Renew to keep your home covered.</p>
                <a className="btn primary small" href={v.amc.contactHref} target="_blank" rel="noopener noreferrer" data-testid="amc-renew">Renew on WhatsApp</a>
              </div>
            )}
          </section>
        )}

        {showAmcPlans && (
          <section id="amc-plans" className="cp-card cp-anchor cp-amc-offer" aria-labelledby="amcp-h" data-testid="amc-plans">
            <p className="cp-kicker">After handover</p>
            <h2 id="amcp-h">Keep your home looking new</h2>
            <p className="cp-muted small">An Annual Maintenance Contract brings our team back for scheduled check-ups and quick fixes: hinges, paint touch-ups, fittings.{sc.community.homesWithAmc > 0 ? ` ${sc.community.homesWithAmc} ${sc.community.homesWithAmc === 1 ? "home we designed is" : "homes we designed are"} already covered.` : ""}</p>
            <div className="offers">
              {sc.amcPlans.map((o) => <OfferCard key={o.id} token={token} offer={o} sent={sc.interestedOffers.includes(o.id)} />)}
            </div>
          </section>
        )}

        {hasCommunity && (
          <section id="community" className="cp-card cp-anchor cp-community" aria-labelledby="com-h" data-testid="community">
            <p className="cp-kicker">Community</p>
            <h2 id="com-h">The {v.studioName} family</h2>
            <dl className="cp-stats">
              <div><dt>Homes being built</dt><dd data-testid="stat-in-progress">{sc.community.homesInProgress}</dd></div>
              <div><dt>Homes delivered</dt><dd data-testid="stat-delivered">{sc.community.homesDelivered}</dd></div>
              <div><dt>Homes with an AMC</dt><dd>{sc.community.homesWithAmc}</dd></div>
            </dl>
            {sc.testimonials.length > 0 && (
              <div className="quotes">
                {sc.testimonials.slice(0, 6).map((t) => (
                  <figure className="quote" key={t.id} data-testid="testimonial">
                    <blockquote className="pre">&ldquo;{t.quote}&rdquo;</blockquote>
                    <figcaption>{`A ${t.label} family`}</figcaption>
                  </figure>
                ))}
              </div>
            )}
            <div className="cp-refer">
              <p className="strong" style={{ margin: 0 }}>Know someone planning their interiors?</p>
              <p className="cp-muted small" style={{ margin: "2px 0 10px" }}>Share the studio with them. Your own page stays private.</p>
              <a className="btn cp-btn" href={sc.referHref} target="_blank" rel="noopener noreferrer" data-testid="refer">Recommend us on WhatsApp</a>
            </div>
          </section>
        )}

        <div className="cp-divider" role="presentation"><span>Your project in detail</span></div>

        <section id="progress" className="cp-card cp-anchor" aria-labelledby="journey-h">
          <div className="cp-card-head">
            <h2 id="journey-h">Your project journey</h2>
            <span className="cp-date">{v.stagesDone}/{v.stagesTotal} done</span>
          </div>
          {!v.hasUpdates && <p className="cp-muted">Progress will be shown here after the first site update. Below is the plan we agreed.</p>}
          <Journey steps={v.journey} />
          <details className="cp-details">
            <summary>See the detailed schedule</summary>
            <p className="cp-muted small">Each stage as planned (thin bar) and as now expected (thick bar).</p>
            <Timeline rows={v.timeline.rows} axisStart={v.timeline.axisStart} axisEnd={v.timeline.axisEnd} today={v.timeline.today} />
          </details>
        </section>

        {photos.length > 0 && (
          <section id="photos" className="cp-card cp-anchor" aria-labelledby="photos-h">
            <div className="cp-card-head">
              <h2 id="photos-h">Photos from site</h2>
              <span className="cp-date">{photos.length} {photos.length === 1 ? "photo" : "photos"}</span>
            </div>
            <PhotoGallery photos={photos} />
          </section>
        )}

        <section id="diary" className="cp-card cp-anchor" aria-labelledby="up-h" data-testid="updates">
          <h2 id="up-h">Site diary</h2>
          <p className="cp-muted small">Every update from site, newest first, checked by the studio before it reaches you.</p>
          {v.updates.length === 0 && <p className="cp-muted">The first update from the site will appear here soon.</p>}
          <ol className="diary">
            {v.updates.map((u) => (
              <li className="update" key={u.id} data-testid="update">
                <div className="when">{u.dateLabel}</div>
                <div className="msg pre">{u.message}</div>
                <PhotoGrid photos={u.photos} />
              </li>
            ))}
          </ol>
        </section>

        <section className="cp-card cp-studio" aria-labelledby="studio-h">
          <h2 id="studio-h">Your studio</h2>
          <p className="cp-muted">Questions about a choice, a date or something you saw in a photo? Message us and the team will get back to you.</p>
          <a className="btn cp-btn" href={v.studioHref} target="_blank" rel="noopener noreferrer" data-testid="contact-studio">Message {v.studioName} on WhatsApp</a>
          <p className="note" style={{ margin: "12px 0 0" }}>Dates are estimates based on the latest approved site update.</p>
        </section>
      </div>

      <div className="cp-dock">
        <div className="cp-dock-inner">
          <span className="cp-dock-text">{v.complete ? "Your home is ready" : v.hasUpdates ? `Handover expected ${v.expectedHandover}` : v.studioName}</span>
          <a className="cp-dock-btn" href={v.studioHref} target="_blank" rel="noopener noreferrer">Message us</a>
        </div>
      </div>
    </main>
  );
}
