import { redirect } from "next/navigation"

/** Moved into Settings. Old links and alert deep links land on the right tab. */
export default function Moved() {
  redirect("/settings?tab=business&section=verification")
}
