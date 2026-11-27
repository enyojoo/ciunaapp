/**
 * Carrier guides ("How to send an order") shown to sellers on the Delivery and pickup page and on delivery requests.
 * These are the built-in texts. Office can override any single text per language (stored in `marketplace_settings` under
 * `carrier_guides`); an override wins, and clearing it brings the built-in text back.
 * The RUSSIAN TEXT IS A DRAFT for the owner to approve (decision D9 in docs/build-plan/pickup-and-delivery-request.md).
 */
export type GuideLang = "en" | "ru" | "fr" | "es" | "zh" | "pt"
export const GUIDE_LANGS: GuideLang[] = ["en", "ru", "fr", "es", "zh", "pt"]
export const GUIDE_MAX_LENGTH = 600

export const CARRIER_GUIDE_DEFAULTS: Record<GuideLang, Record<string, string>> = {
  "en": {
    "guide.sheet.title": "How to send an order",
    "guide.sheet.help": "Pick a way to send. The buyer pays the carrier directly.",
    "guide.carrier.yandex": "Yandex Go",
    "guide.carrier.boxberry": "Boxberry",
    "guide.yandex.title": "How to send with Yandex Go",
    "guide.yandex.lead": "Book a courier in the Yandex Go app, then add the details here.",
    "guide.yandex.step1": "Open Yandex Go and choose Delivery.",
    "guide.yandex.step2": "Set your pickup address as the sender and the buyer's address and phone from this order.",
    "guide.yandex.step3": "Pick a tariff, check the price and book the courier.",
    "guide.yandex.step4": "In the Yandex Go order, copy the tracking link and the expected time.",
    "guide.yandex.step5": "Come back here and tap Send to buyer.",
    "guide.yandex.note": "The buyer pays the courier directly. Tell them the price in the note.",
    "guide.boxberry.title": "How to send with Boxberry",
    "guide.boxberry.lead": "Hand the parcel to Boxberry, then add the tracking details here.",
    "guide.boxberry.step1": "Pack the order and write the order number on the parcel.",
    "guide.boxberry.step2": "Take it to a Boxberry point, or book a pick-up in the Boxberry app or on the site.",
    "guide.boxberry.step3": "Ask for the tracking number, or copy the tracking link.",
    "guide.boxberry.step4": "Add them here with the expected delivery date.",
    "guide.boxberry.step5": "Tap Send to buyer.",
    "guide.boxberry.note": "Boxberry delivery to a pickup point may take several days. Say so in the note.",
    "guide.own.title": "How to send with your own courier",
    "guide.own.lead": "Use your own courier or driver.",
    "guide.own.step1": "Give your courier the buyer's address, phone and delivery window.",
    "guide.own.step2": "Write the courier's name or phone in the note, so the buyer can reach them.",
    "guide.own.step3": "Enter the time you expect to arrive.",
    "guide.own.step4": "Tap Send to buyer, then mark the order delivered when it is done.",
    "guide.own.note": "No tracking link is needed."
  },
  "ru": {
    "guide.sheet.title": "Как отправить заказ",
    "guide.sheet.help": "Выберите способ отправки. Покупатель платит перевозчику напрямую.",
    "guide.carrier.yandex": "Yandex Go",
    "guide.carrier.boxberry": "Boxberry",
    "guide.yandex.title": "Как отправить через Яндекс Go",
    "guide.yandex.lead": "Закажите курьера в приложении Яндекс Go, затем добавьте данные здесь.",
    "guide.yandex.step1": "Откройте Яндекс Go и выберите «Доставка».",
    "guide.yandex.step2": "Укажите ваш адрес как адрес отправителя, а адрес и телефон покупателя возьмите из этого заказа.",
    "guide.yandex.step3": "Выберите тариф, проверьте цену и закажите курьера.",
    "guide.yandex.step4": "В заказе Яндекс Go скопируйте ссылку для отслеживания и ожидаемое время.",
    "guide.yandex.step5": "Вернитесь сюда и нажмите «Отправить покупателю».",
    "guide.yandex.note": "Покупатель платит курьеру напрямую. Напишите ему цену в заметке.",
    "guide.boxberry.title": "Как отправить через Boxberry",
    "guide.boxberry.lead": "Передайте посылку в Boxberry, затем добавьте данные отслеживания здесь.",
    "guide.boxberry.step1": "Упакуйте заказ и напишите на посылке номер заказа.",
    "guide.boxberry.step2": "Отнесите её в пункт Boxberry или закажите вызов курьера в приложении или на сайте Boxberry.",
    "guide.boxberry.step3": "Узнайте трек-номер или скопируйте ссылку для отслеживания.",
    "guide.boxberry.step4": "Добавьте их здесь вместе с ожидаемой датой доставки.",
    "guide.boxberry.step5": "Нажмите «Отправить покупателю».",
    "guide.boxberry.note": "Доставка в пункт Boxberry может занять несколько дней. Напишите об этом в заметке.",
    "guide.own.title": "Как отправить через своего курьера",
    "guide.own.lead": "Используйте своего курьера или водителя.",
    "guide.own.step1": "Передайте курьеру адрес, телефон покупателя и желаемое время доставки.",
    "guide.own.step2": "Напишите имя или телефон курьера в заметке, чтобы покупатель мог с ним связаться.",
    "guide.own.step3": "Укажите время, когда рассчитываете приехать.",
    "guide.own.step4": "Нажмите «Отправить покупателю», а когда заказ будет доставлен, отметьте его доставленным.",
    "guide.own.note": "Ссылка для отслеживания не нужна."
  },
  "fr": {
    "guide.sheet.title": "Comment envoyer une commande",
    "guide.sheet.help": "Choisissez un mode d'envoi. L'acheteur paie directement le transporteur.",
    "guide.carrier.yandex": "Yandex Go",
    "guide.carrier.boxberry": "Boxberry",
    "guide.yandex.title": "Envoyer avec Yandex Go",
    "guide.yandex.lead": "Réservez un coursier dans l'application Yandex Go, puis ajoutez les détails ici.",
    "guide.yandex.step1": "Ouvrez Yandex Go et choisissez Livraison.",
    "guide.yandex.step2": "Indiquez votre adresse comme expéditeur, et l'adresse et le téléphone de l'acheteur figurant sur cette commande.",
    "guide.yandex.step3": "Choisissez un tarif, vérifiez le prix et réservez le coursier.",
    "guide.yandex.step4": "Dans la commande Yandex Go, copiez le lien de suivi et l'heure prévue.",
    "guide.yandex.step5": "Revenez ici et appuyez sur Envoyer à l'acheteur.",
    "guide.yandex.note": "L'acheteur paie directement le coursier. Indiquez-lui le prix dans la note.",
    "guide.boxberry.title": "Envoyer avec Boxberry",
    "guide.boxberry.lead": "Confiez le colis à Boxberry, puis ajoutez les informations de suivi ici.",
    "guide.boxberry.step1": "Emballez la commande et écrivez le numéro de commande sur le colis.",
    "guide.boxberry.step2": "Déposez-le dans un point Boxberry, ou réservez un enlèvement dans l'application ou sur le site Boxberry.",
    "guide.boxberry.step3": "Demandez le numéro de suivi, ou copiez le lien de suivi.",
    "guide.boxberry.step4": "Ajoutez-les ici avec la date de livraison prévue.",
    "guide.boxberry.step5": "Appuyez sur Envoyer à l'acheteur.",
    "guide.boxberry.note": "La livraison Boxberry vers un point de retrait peut prendre plusieurs jours. Dites-le dans la note.",
    "guide.own.title": "Envoyer avec votre propre coursier",
    "guide.own.lead": "Utilisez votre coursier ou votre chauffeur.",
    "guide.own.step1": "Donnez à votre coursier l'adresse, le téléphone et la plage de livraison de l'acheteur.",
    "guide.own.step2": "Écrivez le nom ou le téléphone du coursier dans la note, pour que l'acheteur puisse le joindre.",
    "guide.own.step3": "Indiquez l'heure à laquelle vous pensez arriver.",
    "guide.own.step4": "Appuyez sur Envoyer à l'acheteur, puis marquez la commande comme livrée une fois terminée.",
    "guide.own.note": "Aucun lien de suivi n'est nécessaire."
  },
  "es": {
    "guide.sheet.title": "Cómo enviar un pedido",
    "guide.sheet.help": "Elige cómo enviar. El comprador paga al transportista directamente.",
    "guide.carrier.yandex": "Yandex Go",
    "guide.carrier.boxberry": "Boxberry",
    "guide.yandex.title": "Cómo enviar con Yandex Go",
    "guide.yandex.lead": "Reserva un mensajero en la app de Yandex Go y añade los detalles aquí.",
    "guide.yandex.step1": "Abre Yandex Go y elige Entrega.",
    "guide.yandex.step2": "Indica tu dirección como remitente, y la dirección y el teléfono del comprador de este pedido.",
    "guide.yandex.step3": "Elige una tarifa, revisa el precio y reserva el mensajero.",
    "guide.yandex.step4": "En el pedido de Yandex Go, copia el enlace de seguimiento y la hora prevista.",
    "guide.yandex.step5": "Vuelve aquí y pulsa Enviar al comprador.",
    "guide.yandex.note": "El comprador paga al mensajero directamente. Dile el precio en la nota.",
    "guide.boxberry.title": "Cómo enviar con Boxberry",
    "guide.boxberry.lead": "Entrega el paquete a Boxberry y añade aquí los datos de seguimiento.",
    "guide.boxberry.step1": "Empaqueta el pedido y escribe el número de pedido en el paquete.",
    "guide.boxberry.step2": "Llévalo a un punto Boxberry, o reserva una recogida en la app o en el sitio de Boxberry.",
    "guide.boxberry.step3": "Pide el número de seguimiento, o copia el enlace de seguimiento.",
    "guide.boxberry.step4": "Añádelos aquí junto con la fecha de entrega prevista.",
    "guide.boxberry.step5": "Pulsa Enviar al comprador.",
    "guide.boxberry.note": "La entrega de Boxberry en un punto de recogida puede tardar varios días. Dilo en la nota.",
    "guide.own.title": "Cómo enviar con tu propio mensajero",
    "guide.own.lead": "Usa tu propio mensajero o conductor.",
    "guide.own.step1": "Dale a tu mensajero la dirección, el teléfono y la franja de entrega del comprador.",
    "guide.own.step2": "Escribe en la nota el nombre o el teléfono del mensajero, para que el comprador pueda contactarlo.",
    "guide.own.step3": "Indica la hora a la que esperas llegar.",
    "guide.own.step4": "Pulsa Enviar al comprador y marca el pedido como entregado cuando esté hecho.",
    "guide.own.note": "No hace falta enlace de seguimiento."
  },
  "zh": {
    "guide.sheet.title": "如何发出订单",
    "guide.sheet.help": "选择发货方式。买家直接向承运方付款。",
    "guide.carrier.yandex": "Yandex Go",
    "guide.carrier.boxberry": "Boxberry",
    "guide.yandex.title": "如何使用 Yandex Go 发货",
    "guide.yandex.lead": "在 Yandex Go 应用中预约骑手，然后在这里填写详情。",
    "guide.yandex.step1": "打开 Yandex Go，选择“配送”。",
    "guide.yandex.step2": "将您的地址设为寄件地址，并填入此订单中买家的地址和电话。",
    "guide.yandex.step3": "选择资费，确认价格并预约骑手。",
    "guide.yandex.step4": "在 Yandex Go 订单中，复制追踪链接和预计时间。",
    "guide.yandex.step5": "回到这里，点按“发送给买家”。",
    "guide.yandex.note": "买家直接向骑手付款。请在备注中告知价格。",
    "guide.boxberry.title": "如何使用 Boxberry 发货",
    "guide.boxberry.lead": "把包裹交给 Boxberry，然后在这里填写追踪信息。",
    "guide.boxberry.step1": "包装订单，并在包裹上写明订单号。",
    "guide.boxberry.step2": "送到 Boxberry 网点，或在 Boxberry 应用或网站上预约上门取件。",
    "guide.boxberry.step3": "索取追踪号，或复制追踪链接。",
    "guide.boxberry.step4": "把它们连同预计送达日期填在这里。",
    "guide.boxberry.step5": "点按“发送给买家”。",
    "guide.boxberry.note": "Boxberry 送到自提点可能需要几天。请在备注中说明。",
    "guide.own.title": "如何使用自己的骑手发货",
    "guide.own.lead": "使用您自己的骑手或司机。",
    "guide.own.step1": "把买家的地址、电话和送达时间段告诉骑手。",
    "guide.own.step2": "在备注中写上骑手的姓名或电话，方便买家联系。",
    "guide.own.step3": "填写您预计送达的时间。",
    "guide.own.step4": "点按“发送给买家”，送达后再将订单标记为已送达。",
    "guide.own.note": "无需追踪链接。"
  },
  "pt": {
    "guide.sheet.title": "Como enviar um pedido",
    "guide.sheet.help": "Escolha como enviar. O comprador paga à transportadora diretamente.",
    "guide.carrier.yandex": "Yandex Go",
    "guide.carrier.boxberry": "Boxberry",
    "guide.yandex.title": "Como enviar com o Yandex Go",
    "guide.yandex.lead": "Solicite um entregador no app Yandex Go e depois adicione os detalhes aqui.",
    "guide.yandex.step1": "Abra o Yandex Go e escolha Entrega.",
    "guide.yandex.step2": "Informe seu endereço como remetente e o endereço e o telefone do comprador deste pedido.",
    "guide.yandex.step3": "Escolha uma tarifa, confira o preço e solicite o entregador.",
    "guide.yandex.step4": "No pedido do Yandex Go, copie o link de rastreamento e o horário previsto.",
    "guide.yandex.step5": "Volte aqui e toque em Enviar ao comprador.",
    "guide.yandex.note": "O comprador paga ao entregador diretamente. Informe o preço na observação.",
    "guide.boxberry.title": "Como enviar com a Boxberry",
    "guide.boxberry.lead": "Entregue o pacote à Boxberry e depois adicione aqui os dados de rastreamento.",
    "guide.boxberry.step1": "Embale o pedido e escreva o número do pedido no pacote.",
    "guide.boxberry.step2": "Leve-o a um ponto Boxberry ou agende uma coleta no app ou no site da Boxberry.",
    "guide.boxberry.step3": "Peça o código de rastreamento ou copie o link de rastreamento.",
    "guide.boxberry.step4": "Adicione-os aqui com a data de entrega prevista.",
    "guide.boxberry.step5": "Toque em Enviar ao comprador.",
    "guide.boxberry.note": "A entrega da Boxberry em um ponto de retirada pode levar vários dias. Avise na observação.",
    "guide.own.title": "Como enviar com seu próprio entregador",
    "guide.own.lead": "Use seu próprio entregador ou motorista.",
    "guide.own.step1": "Passe ao entregador o endereço, o telefone e a janela de entrega do comprador.",
    "guide.own.step2": "Escreva o nome ou o telefone do entregador na observação, para o comprador poder falar com ele.",
    "guide.own.step3": "Informe o horário em que você espera chegar.",
    "guide.own.step4": "Toque em Enviar ao comprador e marque o pedido como entregue quando terminar.",
    "guide.own.note": "Não é preciso link de rastreamento."
  }
} as const

/** Every text key a guide has, in display order. */
export const GUIDE_KEYS: string[] = Object.keys(CARRIER_GUIDE_DEFAULTS.en)
/** Office overrides: language, then key, then text. A language or key that is missing means "use the built-in text". */
export type GuideOverrides = Partial<Record<GuideLang, Record<string, string>>>

const isLang = (l: string): l is GuideLang => (GUIDE_LANGS as string[]).includes(l)

/** The text to show: the Office override when there is one, else the built-in text, else English. */
export function guideText(lang: string, key: string, overrides?: GuideOverrides | null): string {
  const l: GuideLang = isLang(lang) ? lang : "en"
  return overrides?.[l]?.[key]?.trim() || CARRIER_GUIDE_DEFAULTS[l][key] || CARRIER_GUIDE_DEFAULTS.en[key] || key
}

/**
 * Validates overrides from Office. Unknown languages or keys are rejected (so a typo cannot silently do nothing), texts are trimmed and
 * limited, and an empty text is dropped (it means "go back to the built-in text"). Returns the cleaned map or the first problem found.
 */
export function cleanGuideOverrides(input: unknown): { ok: true; value: GuideOverrides } | { ok: false; error: "GUIDE_LANG_INVALID" | "GUIDE_KEY_INVALID" | "GUIDE_TEXT_INVALID" | "GUIDE_TEXT_TOO_LONG" } {
  if (input == null || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: "GUIDE_LANG_INVALID" }
  const out: GuideOverrides = {}
  for (const [lang, texts] of Object.entries(input as Record<string, unknown>)) {
    if (!isLang(lang) || texts == null || typeof texts !== "object" || Array.isArray(texts)) return { ok: false, error: "GUIDE_LANG_INVALID" }
    for (const [key, raw] of Object.entries(texts as Record<string, unknown>)) {
      if (!GUIDE_KEYS.includes(key)) return { ok: false, error: "GUIDE_KEY_INVALID" }
      if (raw != null && typeof raw !== "string") return { ok: false, error: "GUIDE_TEXT_INVALID" }
      const text = String(raw ?? "").trim()
      if (text.length > GUIDE_MAX_LENGTH) return { ok: false, error: "GUIDE_TEXT_TOO_LONG" }
      if (text) (out[lang] ??= {})[key] = text
    }
  }
  return { ok: true, value: out }
}

export type GuideError = "GUIDE_LANG_INVALID" | "GUIDE_KEY_INVALID" | "GUIDE_TEXT_INVALID" | "GUIDE_TEXT_TOO_LONG"

/**
 * Applies an Office edit to the stored overrides. A text sets or replaces an override; null or an empty text clears it, which brings back
 * the built-in text. Nothing is applied unless the whole patch is valid.
 */
export function applyGuidePatch(current: GuideOverrides, patch: unknown): { ok: true; value: GuideOverrides } | { ok: false; error: GuideError } {
  if (patch == null || typeof patch !== "object" || Array.isArray(patch)) return { ok: false, error: "GUIDE_LANG_INVALID" }
  const next: GuideOverrides = {}
  for (const lang of GUIDE_LANGS) if (current[lang]) next[lang] = { ...current[lang] }
  for (const [lang, texts] of Object.entries(patch as Record<string, unknown>)) {
    if (!isLang(lang) || texts == null || typeof texts !== "object" || Array.isArray(texts)) return { ok: false, error: "GUIDE_LANG_INVALID" }
    for (const [key, raw] of Object.entries(texts as Record<string, unknown>)) {
      if (!GUIDE_KEYS.includes(key)) return { ok: false, error: "GUIDE_KEY_INVALID" }
      if (raw != null && typeof raw !== "string") return { ok: false, error: "GUIDE_TEXT_INVALID" }
      const text = String(raw ?? "").trim()
      if (text.length > GUIDE_MAX_LENGTH) return { ok: false, error: "GUIDE_TEXT_TOO_LONG" }
      const bucket = (next[lang] ??= {})
      if (text) bucket[key] = text
      else delete bucket[key]
      if (!Object.keys(bucket).length) delete next[lang]
    }
  }
  return { ok: true, value: next }
}
