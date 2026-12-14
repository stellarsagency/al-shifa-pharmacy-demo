import { Droplets, FlaskConical, Package, Pill, Syringe, Wind } from "lucide-react";

const ICONS = {
  Tablet: Pill,
  Capsule: Pill,
  Syrup: FlaskConical,
  Injection: Syringe,
  Drops: Droplets,
  Ointment: Droplets,
  Inhaler: Wind,
  Sachet: Package,
};

export default function CategoryIcon({ name, size = 15, className = "" }) {
  const Icon = ICONS[name] || Pill;
  return <Icon size={size} className={className} />;
}
