import { ChevronIcon } from "./Icons.jsx";

export default function ActionButton({ href, label, variant = "secondary", external = false }) {
  const externalProps = external ? { target: "_blank", rel: "noopener" } : {};
  return (
    <a className={`action action--${variant}`} href={href} {...externalProps}>
      <span className="action__label">{label}</span>
      <ChevronIcon className="action__chevron" />
    </a>
  );
}
