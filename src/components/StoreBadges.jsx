import { storeLinksFor } from "../appLinks.js";

// Official badge artwork, saved unmodified in public/badges from Apple's
// developer site and Google's badge generator. Both require it be shown as is.
const BADGES = {
  ios: {
    src: `${import.meta.env.BASE_URL}badges/app-store.svg`,
    alt: "Download on the App Store",
  },
  android: {
    src: `${import.meta.env.BASE_URL}badges/google-play.png`,
    alt: "Get it on Google Play",
  },
};

export default function StoreBadges({ platform }) {
  return (
    <div className="store-badges">
      {storeLinksFor(platform).map((link) => (
        <a
          key={link.store}
          className={`store-badge store-badge--${link.store}`}
          href={link.href}
          target="_blank"
          rel="noopener"
        >
          <img src={BADGES[link.store].src} alt={BADGES[link.store].alt} loading="eager" />
        </a>
      ))}
    </div>
  );
}
