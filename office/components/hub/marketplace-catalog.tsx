"use client"
import { t, tn } from "@/lib/i18n"
import { useEffect, useState } from "react"
import { officeFetch } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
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
  const shownVendor = useLastValue<any>(vendor)
  const shownService = useLastValue<any>(service)
  const banner = message ? (
        <p
          role={saved ? "status" : "alert"}
          className={cn("flex items-center gap-2 rounded-md px-3 py-2 text-sm", saved ? "bg-success-surface text-success-text" : "bg-destructive-surface text-destructive-text")}
        >
          {saved ? <CheckCircle2 className="size-4 shrink-0" aria-hidden /> : null}
          {saved ? t("Saved") : message}
        </p>
      ) : null
  return (
    <div className="space-y-6">
      {!vendor && !service ? banner : null}
      <p className="text-sm text-muted-foreground">
        {t("Products are managed in")}{" "}
        <a className="text-primary-text underline" href="/food/products">{t("Food")}</a> {t("and##list")}{" "}
        <a className="text-primary-text underline" href="/mart/products">{t("Mart")}</a>{t(". Configure fulfilment before publishing.")}
      </p>
      <Card className="gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold">{t("Vendor fulfilment")}</h2>
          <p className="text-sm text-muted-foreground">{t("Pickup details and delivery zones for each vendor.")}</p>
        </div>
        {data.vendors.length === 0 ? (
          <EmptyState icon={Store} title={t("No vendors yet")} hint={t("Vendors added under Food and Mart show here.")} className="py-6" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Vendor")}</TableHead>
                <TableHead>{t("Line")}</TableHead>
                <TableHead>{t("Pickup location")}</TableHead>
                <TableHead className="text-right">{t("Delivery zones")}</TableHead>
                <TableHead className="text-right">{t("Products")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.vendors.map((v: any) => (
                <RecordRow key={v.id} onOpen={() => { setMessage(""); setVendor(v); setZone(emptyZone) }}>
                  <TableCell className="font-medium">{v.name}</TableCell>
                  <TableCell className="capitalize">{t(`${v.service_line_slug}##hub`)}</TableCell>
                  <TableCell className="max-w-[16rem] min-w-0 break-words text-muted-foreground">{v.pickup_location || t("Not set")}</TableCell>
                  <TableCell className="text-right tabular-nums">{data.zones.filter((z: any) => z.vendor_id === v.id).length}</TableCell>
                  <TableCell className="text-right tabular-nums">{data.products.filter((p: any) => p.vendor_id === v.id).length}</TableCell>
                </RecordRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Card className="gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold">{t("Expert booking configuration")}</h2>
          <p className="text-sm text-muted-foreground">{t("Profile is the discovery identity, service is the paid offering, slots are the appointment times.")}</p>
        </div>
        {data.services.length === 0 ? (
          <EmptyState icon={Store} title={t("No expert services yet")} hint={t("Services added under Experts show here.")} className="py-6" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Expert service")}</TableHead>
                <TableHead>{t("Meeting mode")}</TableHead>
                <TableHead>{t("Timezone")}</TableHead>
                <TableHead className="text-right">{t("Upcoming slots")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.services.map((sv: any) => (
                <RecordRow key={sv.id} onOpen={() => { setMessage(""); setService(sv) }}>
                  <TableCell className="font-medium">{sv.title}</TableCell>
                  <TableCell className="capitalize">{t(`${String(sv.fulfillment_type || "online").replace("_", " ")}##hub`)}</TableCell>
                  <TableCell className="text-muted-foreground">{sv.timezone || t("Not set")}</TableCell>
                  <TableCell className="text-right tabular-nums">{sv.upcomingSlots}</TableCell>
                </RecordRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Sheet
        open={!!vendor}
        onOpenChange={(o) => { if (!o) { setVendor(null); setMessage("") } }}
        title={shownVendor?.name ?? t("Vendor")}
        description={t("Pickup details and delivery zones for one vendor.")}
        bodyClassName="space-y-4"
        footer={
          <Button disabled={busy} onClick={() => void save({ ...vendor, kind: "vendor" })}>{t("Save vendor instructions")}</Button>
        }
      >
        {banner}
        {shownVendor ? (() => {
          const vendor = shownVendor
          return (
            <>
              <p className="text-sm text-muted-foreground">
                {tn(data.products.filter((p: any) => p.vendor_id === vendor.id).length, "{n} products", "{n} products")} ·{" "}
                <a
                  className="text-primary-text underline"
                  href={`${process.env.NEXT_PUBLIC_APP_URL || "https://app.ciuna.com"}/${vendor.service_line_slug}/stores/${vendor.slug}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("Preview storefront")}
                </a>
              </p>
              {input(t("Pickup location"), "pickup_location", vendor, setVendor)}
              {input(t("Pickup hours"), "pickup_hours", vendor, setVendor)}
              {input(t("Fulfilment instructions"), "fulfillment_notes", vendor, setVendor)}
              {input(t("Responsible team"), "owner_team", vendor, setVendor)}

              <div className="space-y-3 border-t pt-4">
                <h3 className="text-sm font-semibold">{t("Delivery zones")}</h3>
                {data.zones.filter((z: any) => z.vendor_id === vendor.id).length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("No delivery zones yet. Add one below.")}</p>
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
                              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", z.active ? "bg-success-surface text-success-text" : "bg-neutral-surface text-neutral-text")}>{z.active ? t("Active##zone") : t("Inactive##zone")}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                  </ul>
                )}
                <p className="text-sm font-medium">{zone.id ? t("Edit zone") : t("New zone")}</p>
                {input(t("City identifier"), "city", zone, setZone)}
                {input(t("District identifier"), "district", zone, setZone)}
                {input(t("Flat fee per order"), "fee", zone, setZone, "number")}
                {input(t("Currency"), "currency", zone, setZone)}
                <div className="flex items-center gap-2">
                  <Checkbox id="mc-zone-active" checked={!!zone.active} onCheckedChange={(c) => setZone({ ...zone, active: c === true })} />
                  <label htmlFor="mc-zone-active" className="text-sm">{t("Active##zone")}</label>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="outline" onClick={() => setZone(emptyZone)}>{t("New zone")}</Button>
                  <Button disabled={busy} onClick={() => void save({ ...zone, vendor_id: vendor.id, kind: "zone" })}>{t("Save zone")}</Button>
                </div>
              </div>
            </>
          )
        })() : null}
      </Sheet>

      <Sheet
        open={!!service}
        onOpenChange={(o) => { if (!o) { setService(null); setMessage("") } }}
        title={shownService?.title ?? t("Expert service")}
        description={t("Meeting mode, timing and cut-offs.")}
        bodyClassName="space-y-4"
        footer={
          <Button disabled={busy} onClick={() => void save({ ...service, kind: "service" })}>{t("Save booking configuration")}</Button>
        }
      >
        {banner}
        {shownService ? (() => {
          const service = shownService
          return (
            <>
              {!service.upcomingSlots && (
                <p role="status" className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">{t("No upcoming slots. Customers cannot book this service.")}</p>
              )}
              {service.pricing_type === "quote" && (
                <p className="rounded-md bg-neutral-surface px-3 py-2 text-sm text-neutral-text">{t("Quote services cannot be paid online.")}</p>
              )}
              <div className="space-y-1.5">
                <label htmlFor="mc-mode" className="block text-sm font-medium">{t("Meeting mode")}</label>
                <Select value={service.fulfillment_type} onValueChange={(v) => setService({ ...service, fulfillment_type: v })}>
                  <SelectTrigger id="mc-mode"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[["online", "Online"], ["in_person", "In person"], ["both", "Online or in person"]].map(([v, l]) => (
                      <SelectItem key={v} value={v}>{t(l)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {input(t("Meeting or location instructions"), "meeting_instructions", service, setService)}
              {input(t("Timezone (IANA)"), "timezone", service, setService, "text", t("For example Europe/Moscow."))}
              {input(t("Minimum booking lead (minutes)"), "booking_lead_minutes", service, setService, "number")}
              {input(t("Payment cut-off before start (minutes)"), "payment_cutoff_minutes", service, setService, "number")}
            </>
          )
        })() : null}
      </Sheet>

      <Card className="gap-3 p-5">
        <div>
          <h2 className="text-base font-semibold">{t("Products needing fulfilment review")}</h2>
          <p className="text-sm text-muted-foreground">{t("Ambiguous legacy")} <code>vendor</code> {t("modes stay unset until Office picks pickup or delivery.")}</p>
        </div>
        {unreviewed.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-success" aria-hidden />{t("All products have a fulfilment mode.")}</p>
        ) : (
          <ul className="divide-y text-sm">
            {unreviewed.map((p: any) => (
              <li key={p.id} className="py-2">
                <a className="font-medium text-primary-text underline" href={`/${p.service_line_slug || "mart"}/products`}>{p.title}</a>
                <span className="text-muted-foreground"> · {t(`${p.status}##hub`)}{p.fulfillment_type ? ` · ${t("legacy {mode}", { mode: p.fulfillment_type })}` : ""}{p.vendor_id ? "" : ` · ${t("no vendor")}`}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
