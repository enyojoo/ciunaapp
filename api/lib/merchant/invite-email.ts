import { resolveSellerUrl } from "@ciuna/shared"
import { defaultSenders } from "./notify"

/** The invitation, written in the inviter's language (the invited person has no account yet to read one from). */
const TEXT: Record<string, { subject: (s: string) => string; body: (s: string) => string; open: string }> = {
  en: { subject: (s) => `Join ${s} on Ciuna`, body: (s) => `You are invited to work on ${s} in Ciuna Seller. The link works with this email address.`, open: "Accept the invitation" },
  ru: { subject: (s) => `Приглашение в ${s} на Ciuna`, body: (s) => `Вас пригласили работать с ${s} в Ciuna Seller. Ссылка действует для этого адреса почты.`, open: "Принять приглашение" },
  fr: { subject: (s) => `Rejoignez ${s} sur Ciuna`, body: (s) => `Vous êtes invité à travailler avec ${s} dans Ciuna Seller. Le lien fonctionne avec cette adresse e-mail.`, open: "Accepter l'invitation" },
  es: { subject: (s) => `Únete a ${s} en Ciuna`, body: (s) => `Te han invitado a trabajar en ${s} en Ciuna Seller. El enlace funciona con este correo.`, open: "Aceptar la invitación" },
  pt: { subject: (s) => `Junte-se a ${s} no Ciuna`, body: (s) => `Foi convidado para trabalhar em ${s} no Ciuna Seller. A ligação funciona com este endereço de email.`, open: "Aceitar o convite" },
  zh: { subject: (s) => `邀请您加入 Ciuna 上的 ${s}`, body: (s) => `您受邀在 Ciuna Seller 中管理 ${s}。该链接仅适用于此邮箱。`, open: "接受邀请" },
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)

/** True when the email went out. A failure never loses the invitation: the inviter still has the link to share. */
export async function emailInvite(to: string, store: string, token: string, language: string | null | undefined): Promise<boolean> {
  const t = TEXT[language || "en"] ?? TEXT.en
  const link = `${resolveSellerUrl()}/onboarding?invite=${encodeURIComponent(token)}`
  try {
    await defaultSenders.email(to, t.subject(store), `<p>${escapeHtml(t.body(store))}</p><p><a href="${escapeHtml(link)}">${escapeHtml(t.open)}</a></p>`, `${t.body(store)}\n\n${link}`)
    return true
  } catch (e) {
    console.error("invite email failed", e instanceof Error ? e.message : e)
    return false
  }
}
