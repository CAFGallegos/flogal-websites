// Home, built as flogalhq.com's: hero, three tiles, proof strip, light cards,
// dark band. Blur (.glass) only over a photo; flat ground gets .glass-lite.
import type { HeroPhoto } from "@/sites/schema";
import type { View } from "./context";
import { Draft } from "./Draft";

function Photo({ photo }: { photo: HeroPhoto }) {
  return (
    <div className="hero-photo-layer">
      <div className="hero-bg">
        <picture>
          {photo.sources.length > 0 && (
            <source
              type="image/webp"
              srcSet={photo.sources.map((s) => `${s.src} ${s.width}w`).join(", ")}
              sizes="(min-width:861px) 1536px, 100vw"
            />
          )}
          <img src={photo.src} width={photo.width} height={photo.height} alt="" fetchPriority="high" decoding="async" />
        </picture>
      </div>
      <div className="hero-bottom-feather" />
    </div>
  );
}

export function Home({ view }: { view: View }) {
  const { site, locale, t, href } = view;
  const photo = site.home.heroPhoto;
  const surface = photo ? "glass glass--photo" : "glass-lite";
  const tiles = [
    { label: t.home.tiles.positions, to: "/careers" },
    { label: t.home.tiles.apply, to: "/careers#apply" },
    { label: t.home.tiles.contact, to: "/contact" },
  ];

  return (
    <>
      <section className={photo ? "hero hero--photo" : "hero hero--flat"}>
        {photo && <Photo photo={photo} />}
        <div className="hero-copy-zone">
          {photo && <div className="hero-veil" aria-hidden="true" />}
          <div className="hero-inner">
            <div className="hero-copy">
              <span className="eyebrow">{site.home.eyebrow[locale]}</span>
              <Draft on={site.home.eyebrow.draft} label={t.draft} />
              <h1 className="hero-title">{site.home.title[locale]}</h1>
              <Draft on={site.home.title.draft} label={t.draft} />
              <p className="hero-sub">{site.home.lede[locale]}</p>
              <Draft on={site.home.lede.draft} label={t.draft} />{" "}
              <div className="hero-actions">
                <a href={href("/careers")} className={`btn-outline glass-ctl ${surface}`}>
                  {t.home.cta} <span aria-hidden="true">→</span>
                </a>
              </div>
            </div>
          </div>
          {photo && (
            <div className="hero-caption" tabIndex={0}>
              <span className="hero-caption-text">{photo.caption[locale]}</span>
              <Draft on={photo.draft} label={t.draft} />
              {photo.note && (
                <span className="hero-ai-note" role="note">
                  {photo.note[locale]}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="tri-wrap">
          <div className="tri-band">
            {tiles.map((tile) => (
              <a key={tile.to} href={href(tile.to)} className={`tb accent-tint ${surface}`}>
                <span className="tb-name">{tile.label}</span>
                <span className="tb-arrow" aria-hidden="true">→</span>
              </a>
            ))}
          </div>
        </div>

        <div className="proof-band">
          <div className="proof-grid">
            {site.home.proof.map((item, i) => (
              <div className="proof-card" key={i}>
                <span className="proof-title">{item.title[locale]}</span>
                <span className="proof-body">{item.body[locale]}</span>
                <Draft on={item.draft} label={t.draft} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="svc-section">
        <div className="svc-head">
          <span className="eyebrow">{t.home.offerEyebrow}</span>
          <h2 className="h2">{t.home.offerTitle}</h2>
        </div>
        <div className="svc-grid">
          {site.home.offer.map((item, i) => (
            <article className="svc-card glass-lite on-light accent-tint" key={i}>
              <h3 className="svc-title">{item.title[locale]}</h3>
              <p className="svc-body">{item.body[locale]}</p>
              <Draft on={item.draft} label={t.draft} />
            </article>
          ))}
        </div>
        <a className="svc-link" href={href("/careers")}>
          {t.home.offerLink} <span aria-hidden="true">→</span>
        </a>
      </section>

      <section className="growth">
        <div className="growth-inner">
          <span className="eyebrow">{t.home.stepsEyebrow}</span>
          <h2 className="h2">{t.home.stepsTitle}</h2>
          <ol className="growth-grid">
            {site.careers.steps.map((step, i) => (
              <li className="growth-card glass-lite" key={i}>
                <h3 className="growth-card-title">{step.title[locale]}</h3>
                <p className="growth-card-body">{step.body[locale]}</p>
                <Draft on={step.draft} label={t.draft} />
              </li>
            ))}
          </ol>
          <a className="growth-cta glass-lite glass-ctl" href={href("/careers#apply")}>
            {t.apply} <span aria-hidden="true">→</span>
          </a>
        </div>
      </section>
    </>
  );
}
