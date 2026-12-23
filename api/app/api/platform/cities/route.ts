import { NextResponse } from "next/server"
import { loadCities } from "@/lib/platform-lists"

export const dynamic = "force-dynamic"

/** Public: cities customers and sellers can pick. Paused ones are left out. -> { cities: [{ nameEn, nameRu, popular }] } */
export async function GET() {
  const { cities } = await loadCities()
  return NextResponse.json({ cities: cities.filter((c) => c.active).map((c) => ({ nameEn: c.nameEn, nameRu: c.nameRu, popular: c.popular })) })
}
