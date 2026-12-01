import Image from "next/image";

export function BrandMark({ size = 36, decorative = false }: { size?: number; decorative?: boolean }) {
  return (
    <Image
      src="/images/brand/shaperadar-logo.webp"
      alt={decorative ? "" : "Shape Radar"}
      width={size}
      height={size}
      className="shrink-0 rounded-full"
    />
  );
}
