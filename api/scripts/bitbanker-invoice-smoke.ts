import dotenv from "dotenv"
dotenv.config({ path: ".env" })

async function main() {
  const clientId = process.argv[2] || "ciuna_23d8d081c2f5437d98043fcd_sand"
  const amount = Number(process.argv[3] || 0)
  const { getPartnerClient, readVerifiedForSbp } = await import("../lib/bitbanker/partner-clients")
  const { createBitbankerSendInvoice } = await import("../lib/bitbanker/invoices")
  const { previewSendQuote } = await import("../lib/bitbanker/send-quote-service")
  const { formatBitbankerApiError, bitbankerRequest } = await import("../lib/bitbanker/client")

  const remote = await getPartnerClient(clientId)
  console.log("GET partner-clients", { verified: readVerifiedForSbp(remote), check_status: remote.check_status })

  let invoiceBaseB = amount
  if (!invoiceBaseB || invoiceBaseB <= 0) {
    const breakdown = await previewSendQuote({
      userId: "smoke",
      sendAmount: 1000,
      sendCurrency: "RUB",
      receiveCurrency: "NGN",
      fulfillmentType: "bank_transfer",
    })
    invoiceBaseB = breakdown.invoiceBaseB
    console.log("quote preview invoiceBaseB", invoiceBaseB, "totalG", breakdown.totalAmount)
  }

  const idem = `ciuna-smoke-${Date.now()}`
  try {
    const inv = await createBitbankerSendInvoice(
      { partnerClientExternalId: clientId, invoiceBaseB, description: "ciuna invoice smoke" },
      idem,
    )
    console.log("POST invoice (partner_client_external_id) OK", { id: inv.id })
    return
  } catch (e) {
    console.error("POST invoice (external_id) FAIL:", formatBitbankerApiError(e))
  }

  for (const label of ["client_id convert", "client_id sbp only", "external simple"]) {
    const body: Record<string, unknown> =
      label === "client_id sbp only"
        ? {
            client_id: clientId,
            currency: "RUBR",
            amount: invoiceBaseB,
            description: "ciuna smoke sbp only",
            sbp_payment: true,
            auto_withdraw: false,
            crypto_payment: false,
          }
        : label === "external simple"
          ? {
              partner_client_external_id: clientId,
              currency: "RUBR",
              amount: invoiceBaseB,
              description: "ciuna smoke simple",
              sbp_payment: true,
              auto_withdraw: false,
              crypto_payment: false,
            }
          : {
              client_id: clientId,
              currency: "RUBR",
              amount: invoiceBaseB,
              description: "ciuna invoice smoke client_id",
              sbp_payment: true,
              is_convert_payments: true,
              take_currency: "USDT",
              payment_currencies: ["RUBR"],
              auto_withdraw: false,
              crypto_payment: false,
            }
    try {
      const inv = await bitbankerRequest<Record<string, unknown>>({
        method: "POST",
        path: "/api/v2/invoices",
        body,
        idempotencyKey: `${idem}-${label.replace(/\s+/g, "-")}`,
      })
      console.log(`POST invoice (${label}) OK`, { id: inv.id })
      return
    } catch (e) {
      console.error(`POST invoice (${label}) FAIL:`, formatBitbankerApiError(e))
    }
  }
  process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})