/**
 * Amazon SES settings that are the same in every environment live here, not in Vercel. The AWS access key and secret stay in the
 * environment (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY). Set SES_REGION, SES_FROM_EMAIL, SES_FROM_NAME or SES_REPLY_TO only to
 * override one of these (for example on a laptop).
 */
export const SES_DEFAULTS = {
  region: "eu-west-2",
  fromEmail: "hello@ciuna.com",
  fromName: "Ciuna",
  replyTo: "support@ciuna.com",
} as const

export const sesRegion = () => process.env.SES_REGION?.trim() || SES_DEFAULTS.region
export const sesFromEmail = () => process.env.SES_FROM_EMAIL?.trim() || SES_DEFAULTS.fromEmail
export const sesFromName = () => process.env.SES_FROM_NAME?.trim() || SES_DEFAULTS.fromName
export const sesReplyTo = () => process.env.SES_REPLY_TO?.trim() || SES_DEFAULTS.replyTo
