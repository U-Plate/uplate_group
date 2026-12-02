import { brand } from "../brand.js";

export default function CardFooter() {
  return (
    <footer className="card-footer">
      <span>{brand.name}</span>
      <span>{brand.year}</span>
    </footer>
  );
}
