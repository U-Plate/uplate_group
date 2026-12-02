import { storeLinksFor } from "../appLinks.js";

// Official badge artwork, loaded from Apple's and Google's own badge services
// (Apple's developer site and Google's badge generator). Shown unmodified, as both require.
const BADGES = {
  ios: {
    src: "https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg",
    alt: "Download on the App Store",
  },
  android: {
    src: "https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png",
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
