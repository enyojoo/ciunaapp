"use client"
import { useEffect, useState } from "react"
import { officeFetch } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { EmptyState } from "@/components/office/empty-state"
import { CheckCircle2, Store } from "lucide-react"
import { cn } from "@/lib/utils"
export function MarketplaceCatalog() {
  const [data, setData] = useState<any>({ vendors: [], zones: [], services: [], products: [] }),
    [vendor, setVendor] = useState<any>(null),
    [service, setService] = useState<any>(null),
    [zone, setZone] = useState<any>({ city: "", district: "", fee: 0, currency: "RUB", active: true }),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false)
  async function load() {
    const r = await officeFetch("/api/admin/marketplace/catalog")
    const d = await r.json()
    if (!r.ok) throw Error(d.error)
    setData(d)
  }
  useEffect(() => {
    void load().catch((e) => setMessage(e.message))
  }, [])
  async function save(body: any) {
    setBusy(true)
    try {
      const r = await officeFetch("/api/admin/marketplace/catalog", {
          method: "POST",
          body: JSON.stringify(body),
        }),
        d = await r.json()
      if (!r.ok) throw Error(d.error)
      await load()
      setMessage("Saved")
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const input = (title: string, key: string, object: any, set: (o: any) => void, type = "text", hint?: string) => {
    const id = `mc-${key}-${object.id ?? "new"}`
    return (
      <div className="space-y-1.5" key={key}>
        <label htmlFor={id} className="block text-sm font-medium">{title}</label>
        <Input id={id} type={type} value={object[key] ?? ""} onChange={(e) => set({ ...object, [key]: e.target.value })} />
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    )
  }
  const emptyZone = { city: "", district: "", fee: 0, currency: "RUB", active: true }
  const unreviewed = data.products.filter((p: any) => !p.fulfillment_mode)
  const saved = message === "Saved"
  return (
    <div className="space-y-6">
      {message ? (
        <p
          role={saved ? "status" : "alert"}
          className={cn("flex items-center gap-2 rounded-md px-3 py-2 text-sm", saved ? "bg-success-surface text-success-text" : "bg-destructive-surface text-destructive-text")}
        >
          {saved ? <CheckCircle2 className="size-4 shrink-0" aria-hidden /> : null}
          {message}
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Products are managed in{" "}
        <a className="text-primary-text underline" href="/food/products">Food</a> and{" "}
        <a className="text-primary-text underline" href="/mart/products">Mart</a>. Configure fulfilment before publishing.
      </p>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card className="gap-4 p-5">
          <div>
            <h2 className="text-base font-semibold">Vendor fulfilment</h2>
            <p className="text-sm text-muted-foreground">Pickup details and delivery zones for one vendor.</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="mc-vendor" className="block text-sm font-medium">Vendor</label>
            <Select
              value={vendor?.id || ""}
              onValueChange={(id) => {
                setVendor(data.vendors.find((v: any) => v.id === id))
                setZone(emptyZone)
              }}
            >
              <SelectTrigger id="mc-vendor"><SelectValue placeholder="Choose a vendor" /></SelectTrigger>
              <SelectContent>
                {data.vendors.map((v: any) => (
                  <SelectItem key={v.id} value={v.id}>{v.name} · {v.service_line_slug}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!vendor ? (
            <EmptyState icon={Store} title="Choose a vendor" hint="Its pickup details and delivery zones show here." className="py-6" />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {data.products.filter((p: any) => p.vendor_id === vendor.id).length} products ·{" "}
                <a
                  className="text-primary-text underline"
                  href={`${process.env.NEXT_PUBLIC_APP_URL || "https://app.ciuna.com"}/${vendor.service_line_slug}/stores/${vendor.slug}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Preview storefront
                </a>
              </p>
              {input("Pickup location", "pickup_location", vendor, setVendor)}
              {input("Pickup hours", "pickup_hours", vendor, setVendor)}
              {input("Fulfilment instructions", "fulfillment_notes", vendor, setVendor)}
              {input("Responsible team", "owner_team", vendor, setVendor)}
              <div className="flex justify-end">
                <Button disabled={busy} onClick={() => void save({ ...vendor, kind: "vendor" })}>Save vendor instructions</Button>
              </div>

              <div className="space-y-3 border-t pt-4">
                <h3 className="text-sm font-semibold">Delivery zones</h3>
                {data.zones.filter((z: any) => z.vendor_id === vendor.id).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No delivery zones yet. Add one below.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.zones
                      .filter((z: any) => z.vendor_id === vendor.id)
                      .map((z: any) => (
                        <li key={z.id}>
                          <button
                            type="button"
                            aria-pressed={zone.id === z.id}
                            className={cn("flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-left text-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", zone.id === z.id && "border-primary bg-primary-tint")}
                            onClick={() => setZone(z)}
                          >
                            <span>{z.city} · {z.district}</span>
                            <span className="flex items-center gap-2">
                              <span className="tabular-nums">{z.fee} {z.currency}</span>
                              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", z.active ? "bg-success-surface text-success-text" : "bg-neutral-surface text-neutral-text")}>{z.active ? "Active" : "Inactive"}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
                <p className="text-sm font-medium">{zone.id ? "Edit zone" : "New zone"}</p>
                {input("City identifier", "city", zone, setZone)}
                {input("District identifier", "district", zone, setZone)}
                {input("Flat fee per order", "fee", zone, setZone, "number")}
                {input("Currency", "currency", zone, setZone)}
                <div className="flex items-center gap-2">
                  <Checkbox id="mc-zone-active" checked={!!zone.active} onCheckedChange={(c) => setZone({ ...zone, active: c === true })} />
                  <label htmlFor="mc-zone-active" className="text-sm">Active</label>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="outline" onClick={() => setZone(emptyZone)}>New zone</Button>
                  <Button disabled={busy} onClick={() => void save({ ...zone, vendor_id: vendor.id, kind: "zone" })}>Save zone</Button>
                </div>
              </div>
            </>
          )}
        </Card>

        <Card className="gap-4 p-5">
          <div>
            <h2 className="text-base font-semibold">Expert booking configuration</h2>
            <p className="text-sm text-muted-foreground">Profile is the discovery identity, service is the paid offering, slots are the appointment times.</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="mc-service" className="block text-sm font-medium">Expert service</label>
            <Select value={service?.id || ""} onValueChange={(id) => setService(data.services.find((sv: any) => sv.id === id))}>
              <SelectTrigger id="mc-service"><SelectValue placeholder="Choose a service" /></SelectTrigger>
              <SelectContent>
                {data.services.map((sv: any) => (
                  <SelectItem key={sv.id} value={sv.id}>{sv.title} · {sv.upcomingSlots} upcoming slots</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!service ? (
            <EmptyState icon={Store} title="Choose a service" hint="Its meeting mode, timing and cut-offs show here." className="py-6" />
          ) : (
            <>
              {!service.upcomingSlots && (
                <p role="status" className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">No upcoming slots. Customers cannot book this service.</p>
              )}
              {service.pricing_type === "quote" && (
                <p className="rounded-md bg-neutral-surface px-3 py-2 text-sm text-neutral-text">Quote services cannot be paid online.</p>
              )}
              <div className="space-y-1.5">
                <label htmlFor="mc-mode" className="block text-sm font-medium">Meeting mode</label>
                <Select value={service.fulfillment_type} onValueChange={(v) => setService({ ...service, fulfillment_type: v })}>
                  <SelectTrigger id="mc-mode"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[["online", "Online"], ["in_person", "In person"], ["both", "Online or in person"]].map(([v, l]) => (
                      <SelectItem key={v} value={v}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {input("Meeting or location instructions", "meeting_instructions", service, setService)}
              {input("Timezone (IANA)", "timezone", service, setService, "text", "For example Europe/Moscow.")}
              {input("Minimum booking lead (minutes)", "booking_lead_minutes", service, setService, "number")}
              {input("Payment cut-off before start (minutes)", "payment_cutoff_minutes", service, setService, "number")}
              <div className="flex justify-end">
                <Button disabled={busy} onClick={() => void save({ ...service, kind: "service" })}>Save booking configuration</Button>
              </div>
            </>
          )}
        </Card>
      </div>

      <Card className="gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold">Products needing fulfilment review</h2>
          <p className="text-sm text-muted-foreground">Ambiguous legacy <code>vendor</code> modes stay unset until Office picks pickup or delivery.</p>
        </div>
        {unreviewed.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-success" aria-hidden />All products have a fulfilment mode.</p>
        ) : (
          <ul className="divide-y text-sm">
            {unreviewed.map((p: any) => (
              <li key={p.id} className="py-2">
                <a className="font-medium text-primary-text underline" href={`/${p.service_line_slug || "mart"}/products`}>{p.title}</a>
                <span className="text-muted-foreground"> · {p.status}{p.fulfillment_type ? ` · legacy ${p.fulfillment_type}` : ""}{p.vendor_id ? "" : " · no vendor"}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
