/** Seller alert copy. Short, plain, one action. English is the fallback for any missing language. */
export type AlertKind = "order_new" | "booking_new" | "payout_update" | "merchant_status" | "message_new" | "listing_review" | "delivery_unarranged" | "order_office_update"
type Lang = "en" | "ru" | "fr" | "es" | "zh" | "pt"
export const ALERT_LANGS: Lang[] = ["en", "ru", "fr", "es", "zh", "pt"]

const T: Record<Lang, Record<string, string>> = {
  en: { ou: "Order {id} updated by Ciuna", ou_disputed_title: "Order {id}: the customer opened a dispute", ou_disputed: "Earnings for this order are on hold while Ciuna reviews it. Open the order and reply to the customer.", ou_cancelled: "Ciuna cancelled this order. Do not prepare or deliver it.", ou_refunded: "Ciuna approved a refund on this order. Open it for details.", ou_rescheduled: "Ciuna moved this booking to a new time.", lr_approved: "Listing approved", lr_approved_body: "{title} is approved and visible to buyers.", lr_rejected: "Listing needs changes", lr_rejected_body: "{title}: {reason}", message_new: "New message on order {id}", message_new_body: "{preview}", order_new: "New order {id}", order_new_body: "{amount} · {title}. Accept it to start.", booking_new: "New booking request {id}", booking_new_body: "{title}{when}. Accept or decline.", payout_approved: "Payout approved", payout_approved_body: "Your payout of {amount} was approved and will be sent soon.", payout_paid: "Payout sent", payout_paid_body: "{net} was sent to your account. Reference: {ref}.", payout_rejected: "Payout rejected", payout_rejected_body: "Your payout of {amount} was rejected: {reason}. The money is back in your balance.", ms_live: "You are approved", ms_live_body: "{name} is live on Ciuna. You can publish listings now.", ms_rejected: "Your application needs changes", ms_rejected_body: "{reason}", ms_suspended: "Your business is suspended", ms_suspended_body: "{reason}", du: "Arrange delivery for order {id}", du_body: "{buyer} is waiting for delivery details. Add the carrier and tracking link.", open: "Open in Ciuna Seller", footer: "You get this because you work on {name}. Change alerts in Settings." },
  ru: { ou: "Ciuna изменила заказ {id}", ou_disputed_title: "Заказ {id}: покупатель открыл спор", ou_disputed: "Выручка по этому заказу удерживается, пока Ciuna разбирается. Откройте заказ и ответьте покупателю.", ou_cancelled: "Ciuna отменила этот заказ. Не готовьте и не доставляйте его.", ou_refunded: "Ciuna одобрила возврат по этому заказу. Подробности в заказе.", ou_rescheduled: "Ciuna перенесла это бронирование на другое время.", lr_approved: "Позиция одобрена", lr_approved_body: "{title} одобрена и видна покупателям.", lr_rejected: "Позицию нужно доработать", lr_rejected_body: "{title}: {reason}", message_new: "Новое сообщение по заказу {id}", message_new_body: "{preview}", order_new: "Новый заказ {id}", order_new_body: "{amount} · {title}. Примите его, чтобы начать.", booking_new: "Новая заявка на бронирование {id}", booking_new_body: "{title}{when}. Примите или отклоните.", payout_approved: "Выплата одобрена", payout_approved_body: "Выплата на {amount} одобрена и скоро будет отправлена.", payout_paid: "Выплата отправлена", payout_paid_body: "{net} отправлено на ваш счёт. Референс: {ref}.", payout_rejected: "Выплата отклонена", payout_rejected_body: "Выплата на {amount} отклонена: {reason}. Деньги вернулись на ваш баланс.", ms_live: "Ваш бизнес одобрен", ms_live_body: "{name} опубликован в Ciuna. Теперь можно публиковать позиции.", ms_rejected: "Заявку нужно доработать", ms_rejected_body: "{reason}", ms_suspended: "Ваш бизнес заблокирован", ms_suspended_body: "{reason}", du: "Организуйте доставку заказа {id}", du_body: "{buyer} ждёт данные о доставке. Укажите перевозчика и ссылку для отслеживания.", open: "Открыть Ciuna Seller", footer: "Вы получаете это, потому что работаете с {name}. Уведомления настраиваются в разделе «Настройки»." },
  fr: { ou: "Commande {id} modifiée par Ciuna", ou_disputed_title: "Commande {id} : le client a ouvert un litige", ou_disputed: "Les gains de cette commande sont retenus pendant l'examen par Ciuna. Ouvrez la commande et répondez au client.", ou_cancelled: "Ciuna a annulé cette commande. Ne la préparez pas et ne la livrez pas.", ou_refunded: "Ciuna a approuvé un remboursement sur cette commande. Voir le détail.", ou_rescheduled: "Ciuna a déplacé cette réservation à un nouvel horaire.", lr_approved: "Offre approuvée", lr_approved_body: "{title} est approuvée et visible par les acheteurs.", lr_rejected: "Offre à modifier", lr_rejected_body: "{title} : {reason}", message_new: "Nouveau message sur la commande {id}", message_new_body: "{preview}", order_new: "Nouvelle commande {id}", order_new_body: "{amount} · {title}. Acceptez-la pour commencer.", booking_new: "Nouvelle demande de réservation {id}", booking_new_body: "{title}{when}. Acceptez ou refusez.", payout_approved: "Versement approuvé", payout_approved_body: "Votre versement de {amount} est approuvé et sera envoyé bientôt.", payout_paid: "Versement envoyé", payout_paid_body: "{net} a été envoyé sur votre compte. Référence : {ref}.", payout_rejected: "Versement refusé", payout_rejected_body: "Votre versement de {amount} a été refusé : {reason}. L'argent est revenu sur votre solde.", ms_live: "Votre entreprise est approuvée", ms_live_body: "{name} est en ligne sur Ciuna. Vous pouvez publier vos offres.", ms_rejected: "Votre dossier doit être modifié", ms_rejected_body: "{reason}", ms_suspended: "Votre entreprise est suspendue", ms_suspended_body: "{reason}", du: "Organisez la livraison de la commande {id}", du_body: "{buyer} attend les détails de livraison. Ajoutez le transporteur et le lien de suivi.", open: "Ouvrir Ciuna Seller", footer: "Vous recevez ceci car vous travaillez sur {name}. Réglez les alertes dans Paramètres." },
  es: { ou: "Ciuna actualizó el pedido {id}", ou_disputed_title: "Pedido {id}: el cliente abrió una disputa", ou_disputed: "Las ganancias de este pedido quedan retenidas mientras Ciuna lo revisa. Abre el pedido y responde al cliente.", ou_cancelled: "Ciuna canceló este pedido. No lo prepares ni lo entregues.", ou_refunded: "Ciuna aprobó un reembolso de este pedido. Ábrelo para ver los detalles.", ou_rescheduled: "Ciuna cambió esta reserva a un nuevo horario.", lr_approved: "Oferta aprobada", lr_approved_body: "{title} está aprobada y visible para los compradores.", lr_rejected: "La oferta necesita cambios", lr_rejected_body: "{title}: {reason}", message_new: "Nuevo mensaje en el pedido {id}", message_new_body: "{preview}", order_new: "Nuevo pedido {id}", order_new_body: "{amount} · {title}. Acéptalo para empezar.", booking_new: "Nueva solicitud de reserva {id}", booking_new_body: "{title}{when}. Acepta o rechaza.", payout_approved: "Pago aprobado", payout_approved_body: "Tu pago de {amount} fue aprobado y se enviará pronto.", payout_paid: "Pago enviado", payout_paid_body: "Se enviaron {net} a tu cuenta. Referencia: {ref}.", payout_rejected: "Pago rechazado", payout_rejected_body: "Tu pago de {amount} fue rechazado: {reason}. El dinero volvió a tu saldo.", ms_live: "Tu negocio está aprobado", ms_live_body: "{name} ya está en Ciuna. Ya puedes publicar tus ofertas.", ms_rejected: "Tu solicitud necesita cambios", ms_rejected_body: "{reason}", ms_suspended: "Tu negocio está suspendido", ms_suspended_body: "{reason}", du: "Organiza la entrega del pedido {id}", du_body: "{buyer} espera los datos de la entrega. Añade el transportista y el enlace de seguimiento.", open: "Abrir Ciuna Seller", footer: "Recibes esto porque trabajas en {name}. Cambia las alertas en Ajustes." },
  zh: { ou: "Ciuna 更新了订单 {id}", ou_disputed_title: "订单 {id}：买家发起了争议", ou_disputed: "在 Ciuna 处理期间，该订单的收入将暂缓结算。请打开订单并回复买家。", ou_cancelled: "Ciuna 已取消此订单，请勿备货或配送。", ou_refunded: "Ciuna 已批准此订单的退款，请打开查看详情。", ou_rescheduled: "Ciuna 已将此预约改到新的时间。", lr_approved: "商品已通过审核", lr_approved_body: "{title} 已通过审核，买家可以看到。", lr_rejected: "商品需要修改", lr_rejected_body: "{title}：{reason}", message_new: "订单 {id} 有新消息", message_new_body: "{preview}", order_new: "新订单 {id}", order_new_body: "{amount} · {title}。请接单开始处理。", booking_new: "新的预约请求 {id}", booking_new_body: "{title}{when}。请接受或拒绝。", payout_approved: "提现已批准", payout_approved_body: "您的 {amount} 提现已批准，即将发出。", payout_paid: "提现已发出", payout_paid_body: "{net} 已发送到您的账户。参考号：{ref}。", payout_rejected: "提现被拒绝", payout_rejected_body: "您的 {amount} 提现被拒绝：{reason}。款项已退回您的余额。", ms_live: "您的企业已通过审核", ms_live_body: "{name} 已在 Ciuna 上线，现在可以发布商品或服务。", ms_rejected: "您的申请需要修改", ms_rejected_body: "{reason}", ms_suspended: "您的企业已被停用", ms_suspended_body: "{reason}", du: "请为订单 {id} 安排配送", du_body: "{buyer} 正在等待配送信息。请填写承运方和跟踪链接。", open: "打开 Ciuna Seller", footer: "您收到此通知是因为您在管理 {name}。可在设置中调整提醒。" },
  pt: { ou: "A Ciuna atualizou o pedido {id}", ou_disputed_title: "Pedido {id}: o cliente abriu uma contestação", ou_disputed: "Os ganhos deste pedido ficam retidos enquanto a Ciuna analisa. Abra o pedido e responda ao cliente.", ou_cancelled: "A Ciuna cancelou este pedido. Não prepare nem entregue.", ou_refunded: "A Ciuna aprovou um reembolso deste pedido. Abra para ver os detalhes.", ou_rescheduled: "A Ciuna remarcou esta reserva para um novo horário.", lr_approved: "Oferta aprovada", lr_approved_body: "{title} foi aprovada e está visível para os compradores.", lr_rejected: "A oferta precisa de ajustes", lr_rejected_body: "{title}: {reason}", message_new: "Nova mensagem no pedido {id}", message_new_body: "{preview}", order_new: "Novo pedido {id}", order_new_body: "{amount} · {title}. Aceite para começar.", booking_new: "Nova solicitação de reserva {id}", booking_new_body: "{title}{when}. Aceite ou recuse.", payout_approved: "Repasse aprovado", payout_approved_body: "Seu repasse de {amount} foi aprovado e será enviado em breve.", payout_paid: "Repasse enviado", payout_paid_body: "{net} foi enviado para sua conta. Referência: {ref}.", payout_rejected: "Repasse recusado", payout_rejected_body: "Seu repasse de {amount} foi recusado: {reason}. O dinheiro voltou para o seu saldo.", ms_live: "Seu negócio foi aprovado", ms_live_body: "{name} está no ar na Ciuna. Você já pode publicar suas ofertas.", ms_rejected: "Sua solicitação precisa de ajustes", ms_rejected_body: "{reason}", ms_suspended: "Seu negócio foi suspenso", ms_suspended_body: "{reason}", du: "Organize a entrega do pedido {id}", du_body: "{buyer} aguarda os dados da entrega. Informe a transportadora e o link de rastreamento.", open: "Abrir Ciuna Seller", footer: "Você recebe isto porque trabalha em {name}. Altere os alertas em Configurações." },
}

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "")
const pick = (lang: string): Lang => (ALERT_LANGS.includes(lang as Lang) ? (lang as Lang) : "en")

import { formatMoneyDisplay } from "@ciuna/shared"
import { SEO_EMAIL_LOGO_LIGHT_URL } from "../seo"

const ZONE_BY_COUNTRY: Record<string, string> = { RU: "Europe/Moscow", NG: "Africa/Lagos", GH: "Africa/Accra", KE: "Africa/Nairobi", CN: "Asia/Shanghai", UZ: "Asia/Tashkent", KZ: "Asia/Almaty", BR: "America/Sao_Paulo", MX: "America/Mexico_City", CO: "America/Bogota" }
const ZONE_LABEL: Record<string, string> = { "Europe/Moscow": "MSK", "Africa/Lagos": "WAT", "Africa/Accra": "GMT", "Africa/Nairobi": "EAT", "Asia/Shanghai": "CST", "Asia/Tashkent": "UZT", "Asia/Almaty": "ALMT", "America/Sao_Paulo": "BRT", "America/Mexico_City": "CST", "America/Bogota": "COT" }
/** Default recipient zone when the user has none stored: the business's operating country, else Moscow. */
export function zoneForCountry(country?: string | null) { return ZONE_BY_COUNTRY[String(country || "").toUpperCase()] || "Europe/Moscow" }
/** "20 Oct 12:00 MSK": always names the zone. */
export function formatWhen(iso: string, zone: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d)
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? ""
  const label = ZONE_LABEL[zone] ?? new Intl.DateTimeFormat("en-GB", { timeZone: zone, timeZoneName: "short" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? zone
  return `${g("day")} ${g("month")} ${g("hour")}:${g("minute")} ${label}`
}

export function renderAlert(kind: AlertKind, payload: Record<string, any>, opts: { lang: string; merchantName: string; portalUrl: string; timeZone?: string }) {
  const l = pick(opts.lang)
  const t = (k: string) => T[l][k] ?? T.en[k] ?? k
  let title = "", body = "", path = "/"
  const money = (v: unknown, c: unknown) => formatMoneyDisplay(v as any, c as any, { breakdown: true })
  if (kind === "order_new") {
    title = fill(t("order_new"), { id: payload.publicId })
    body = fill(t("order_new_body"), { amount: money(payload.amount, payload.currency), title: payload.title || "" })
    path = `/orders/${payload.orderId}`
  } else if (kind === "booking_new") {
    const when = payload.slotStart ? ` · ${formatWhen(payload.slotStart, opts.timeZone || "Europe/Moscow")}` : ""
    title = fill(t("booking_new"), { id: payload.publicId })
    body = fill(t("booking_new_body"), { title: payload.title || "", when })
    path = `/bookings/${payload.orderId}`
  } else if (kind === "message_new") {
    title = fill(t("message_new"), { id: payload.publicId })
    body = fill(t("message_new_body"), { preview: String(payload.preview || "").slice(0, 120) })
    path = `/messages/${payload.orderId}`
  } else if (kind === "delivery_unarranged") {
    title = fill(t("du"), { id: payload.publicId })
    body = fill(t("du_body"), { buyer: payload.buyer || "" })
    path = `/orders/${payload.orderId}`
  } else if (kind === "order_office_update") {
    const change = ["cancelled", "refunded", "rescheduled", "disputed"].includes(payload.change) ? payload.change : "refunded"
    title = fill(t(change === "disputed" ? "ou_disputed_title" : "ou"), { id: payload.publicId })
    body = t(`ou_${change}`)
    path = payload.line === "experts" ? `/bookings/${payload.orderId}` : `/orders/${payload.orderId}`
  } else if (kind === "payout_update") {
    const s = payload.status as "approved" | "paid" | "rejected"
    title = t(`payout_${s}`)
    body = fill(t(`payout_${s}_body`), { amount: money(payload.amount, payload.currency), net: money(payload.net, payload.currency), ref: payload.reference || "", reason: payload.reason || "" })
    path = "/earnings/payouts"
  } else if (kind === "listing_review") {
    const s = payload.status === "approved" ? "approved" : "rejected"
    title = t(`lr_${s}`)
    body = fill(t(`lr_${s}_body`), { title: payload.title || "", reason: String(payload.note || "") })
    path = payload.serviceId ? `/services/${payload.serviceId}` : `/catalog/${payload.productId}`
  } else {
    const s = payload.status as "live" | "rejected" | "suspended"
    title = t(`ms_${s}`)
    body = fill(t(`ms_${s}_body`), { name: payload.name || opts.merchantName, reason: payload.reason || "" })
    path = s === "live" ? "/" : "/setup"
  }
  const url = `${opts.portalUrl.replace(/\/+$/, "")}${path}`
  const footer = fill(t("footer"), { name: opts.merchantName })
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111827"><img src="${SEO_EMAIL_LOGO_LIGHT_URL}" alt="Ciuna" width="96" style="display:block;height:auto;margin:0 0 20px"><h1 style="font-size:20px;margin:0 0 8px">${esc(title)}</h1><p style="font-size:16px;line-height:1.5;color:#52596B;margin:0 0 20px">${esc(body)}</p><a href="${esc(url)}" style="display:inline-block;background:#CD4B0E;color:#FFFFFF;font-weight:600;padding:12px 20px;border-radius:12px;text-decoration:none">${esc(t("open"))}</a><p style="font-size:13px;color:#52596B;margin:24px 0 0">${esc(footer)}</p></div>`
  return { title, body, url, openLabel: t("open"), footer, html, text: `${title}\n${body}\n${url}\n\n${footer}` }
}
