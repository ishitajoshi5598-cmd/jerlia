import { DiamondShape } from "./graphics/DiamondShape";

type Props = {
  shape: string;
  className?: string;
};

/**
 * Small line illustration for a diamond shape. The drawings live in
 * components/graphics so the home row, filters and /shapes page share them.
 */
export function ShapeIcon({ shape, className = "h-6 w-6" }: Props) {
  return <DiamondShape shape={shape} className={className} />;
}
