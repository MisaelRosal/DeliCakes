import Image from "next/image";

export function BrandLogo({
  variant = "mark",
  className,
  priority = false,
}: {
  variant?: "full" | "mark";
  className: string;
  priority?: boolean;
}) {
  const isFull = variant === "full";

  return (
    <Image
      src={isFull ? "/delicakes-logo.svg" : "/delicakes-mark.svg"}
      alt={isFull ? "DeliCakes" : ""}
      width={isFull ? 768 : 320}
      height={isFull ? 450 : 300}
      className={className}
      priority={priority}
    />
  );
}