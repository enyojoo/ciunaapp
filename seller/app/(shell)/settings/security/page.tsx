import { redirect } from "next/navigation"

/** Moved into Settings. */
export default function Moved() {
  redirect("/settings?tab=security")
}
