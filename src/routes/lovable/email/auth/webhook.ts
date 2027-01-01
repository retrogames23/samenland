import * as React from 'react'
import { createAuthEmailHandler } from '@lovable.dev/email-js'
import { createFileRoute } from '@tanstack/react-router'
import { AuthMail } from '@/lib/email-templates/auth-mail'
import { langOfAuthLink } from '@/lib/auth-mail-lang'
import { AUTH_MAIL, type AuthMailKind } from '@/game/lang/auth-mail'

// Configuration
const SITE_NAME = "Samenland"
const SENDER_DOMAIN = "notify.samenland.app"
const FROM_DOMAIN = "samenland.app"

/** Subject and letter of one kind, in the language the link carries. */
const mail = (kind: AuthMailKind) => (data: { url: string; email: string; new_email: string | null; token: string | null }) => {
  const lang = langOfAuthLink(data.url)
  return {
    subject: AUTH_MAIL[lang][kind].subject,
    element: React.createElement(AuthMail, {
      kind,
      lang,
      ...(kind === 'reauthentication'
        ? { code: data.token ?? '' }
        : { url: data.url, email: (kind === 'email_change' && data.new_email) || data.email }),
    }),
  }
}

// The SDK handler owns verification, dispatch, and retry semantics; this file
// owns only the email decisions: subjects, templates, and per-type props.
export const Route = createFileRoute("/lovable/email/auth/webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: ({ request }) => {
        const handler = createAuthEmailHandler({
          apiKey: process.env['LOVABLE_API_KEY']!,
          from: { name: SITE_NAME, address: `noreply@${FROM_DOMAIN}` },
          senderDomain: SENDER_DOMAIN,
          sendUrl: process.env['LOVABLE_SEND_URL'],
          emails: {
            signup: mail('signup'),
            invite: mail('invite'),
            magiclink: mail('magiclink'),
            recovery: mail('recovery'),
            email_change: mail('email_change'),
            reauthentication: mail('reauthentication'),
          },
        })
        return handler(request)
      },
    },
  },
})
