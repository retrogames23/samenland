import * as React from 'react'
import { render } from '@react-email/render'
import { createFileRoute } from '@tanstack/react-router'
import { AuthMail } from '@/lib/email-templates/auth-mail'
import type { AuthMailKind } from '@/game/lang/auth-mail'

// Sample data for preview mode ONLY (not used in actual email sending).
// The sample email uses a fixed placeholder (RFC 6761 .test TLD) so the Go backend
// can always find-and-replace it with the actual recipient when sending test emails.
const SAMPLE_EMAIL = "user@example.test"
const SAMPLE = { lang: null, url: "https://samenland.app", token: '123456', oldEmail: SAMPLE_EMAIL, newEmail: SAMPLE_EMAIL }
const KINDS: readonly string[] = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'reauthentication'] satisfies AuthMailKind[]

export const Route = createFileRoute("/lovable/email/auth/preview")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env['LOVABLE_API_KEY']

        if (!apiKey) {
          return Response.json(
            { error: 'Server configuration error' },
            { status: 500 }
          )
        }

        // Verify the caller is authorized with LOVABLE_API_KEY
        const authHeader = request.headers.get('Authorization')
        if (!authHeader || authHeader !== `Bearer ${apiKey}`) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        let type: string
        try {
          const body = await request.json()
          type = body.type
        } catch {
          return Response.json(
            { error: 'Invalid JSON in request body' },
            { status: 400 }
          )
        }

        if (!KINDS.includes(type)) {
          return Response.json(
            { error: `Unknown email type: ${type}` },
            { status: 400 }
          )
        }

        const html = await render(React.createElement(AuthMail, { ...SAMPLE, kind: type as AuthMailKind }))

        return new Response(html, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      },
    },
  },
})
