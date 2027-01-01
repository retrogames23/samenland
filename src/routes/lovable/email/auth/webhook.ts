import * as React from 'react'
import { createAuthEmailHandler, type AuthEmailHookData } from '@lovable.dev/email-js'
import { createFileRoute } from '@tanstack/react-router'
import { AuthMail, authMailSubject } from '@/lib/email-templates/auth-mail'
import type { AuthMailKind } from '@/game/lang/auth-mail'
import { langOfAuthUrl } from '@/lib/auth-mail-lang'

// Configuration
const SITE_NAME = "Samenland"
const SENDER_DOMAIN = "notify.samenland.app"
const FROM_DOMAIN = "samenland.app"

const mail = (kind: AuthMailKind) => (data: AuthEmailHookData) => {
  const lang = langOfAuthUrl(data.url) ?? langOfAuthUrl(data.callback_url)
  return {
    subject: authMailSubject(kind, lang),
    element: React.createElement(AuthMail, { kind, lang, url: data.url, token: data.token, oldEmail: data.old_email, newEmail: data.new_email }),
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
