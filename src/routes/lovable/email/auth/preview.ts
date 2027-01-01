import * as React from 'react'
import { render } from '@react-email/render'
import { createFileRoute } from '@tanstack/react-router'
import { AuthMail, type AuthMailProps } from '@/lib/email-templates/auth-mail'
import type { AuthMailKind } from '@/game/lang/auth-mail'

// Sample data for preview mode ONLY (not used in actual email sending).
// URLs are baked in at scaffold time from the project's real data.
// The sample email uses a fixed placeholder (RFC 6761 .test TLD) so the Go backend
// can always find-and-replace it with the actual recipient when sending test emails,
// even if the project's domain has changed since the template was scaffolded.
const SAMPLE_PROJECT_URL = "https://samenland.lovable.app"
const SAMPLE_EMAIL = "user@example.test"
const SAMPLE_DATA: Record<AuthMailKind, Omit<AuthMailProps, 'kind' | 'lang'>> = {
  signup: { url: SAMPLE_PROJECT_URL, email: SAMPLE_EMAIL },
  invite: { url: SAMPLE_PROJECT_URL, email: SAMPLE_EMAIL },
  magiclink: { url: SAMPLE_PROJECT_URL, email: SAMPLE_EMAIL },
  recovery: { url: SAMPLE_PROJECT_URL, email: SAMPLE_EMAIL },
  email_change: { url: SAMPLE_PROJECT_URL, email: SAMPLE_EMAIL },
  reauthentication: { code: '123456' },
}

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

        if (!Object.hasOwn(SAMPLE_DATA, type)) {
          return Response.json(
            { error: `Unknown email type: ${type}` },
            { status: 400 }
          )
        }

        const kind = type as AuthMailKind
        const html = await render(React.createElement(AuthMail, { kind, lang: 'de', ...SAMPLE_DATA[kind] }))

        return new Response(html, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      },
    },
  },
})
