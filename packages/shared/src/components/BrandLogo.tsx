import { BRAND } from "../constants/brand"

export interface BrandLogoProps {
  href?: string
  className?: string
  size?: "sm" | "md" | "lg"
  /** The four circles alone, for narrow rails. */
  mark?: boolean
  /** White, for the hero and photography. */
  onDark?: boolean
}

export function BrandLogo({ href, className = "", size = "md", mark, onDark }: BrandLogoProps) {
  const sizeClasses = {
    sm: "h-4",
    md: "h-6",
    lg: "h-7",
  }

  const classes = `w-auto object-contain ${sizeClasses[size]} ${onDark ? "brightness-0 invert" : ""} ${className}`
  const img = mark ? (
    <svg viewBox="0 0 1074 1121" role="img" aria-label={`${BRAND.name} Logo`} className={classes} fill="#F97316">
      <circle cx="256" cy="302.5" r="256" />
      <circle cx="818" cy="302.5" r="256" />
      <circle cx="256" cy="864.5" r="256" />
      <circle cx="818" cy="864.5" r="256" />
    </svg>
  ) : (
    <img src={BRAND.logo || "/placeholder.svg"} alt={`${BRAND.name} Logo`} className={classes} />
  )

  if (href) {
    return <a href={href}>{img}</a>
  }

  return img
}
