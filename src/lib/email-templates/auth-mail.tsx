import * as React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Img, Preview, Section, Text } from '@react-email/components'
import { RTL, type Lang } from '@/game/i18n'
import { AUTH_MAIL, type AuthMailKind } from '@/game/lang/auth-mail'

export interface AuthMailProps {
  kind: AuthMailKind
  /** null = unknown: German and English below each other. */
  lang: Lang | null
  url?: string | undefined
  token?: string | null | undefined
  oldEmail?: string | null | undefined
  newEmail?: string | null | undefined
}

const langsOf = (lang: Lang | null): Lang[] => (lang ? [lang] : ['de', 'en'])
export const authMailSubject = (kind: AuthMailKind, lang: Lang | null) => langsOf(lang).map((l) => AUTH_MAIL[l][kind].subject).join(' / ')

/** All account mails: same parchment as the other letters of Samenland. */
export const AuthMail = ({ kind, lang, url, token, oldEmail, newEmail }: AuthMailProps) => {
  const langs = langsOf(lang), first = langs[0]!
  return (
    <Html lang={first} dir={RTL[first] ? 'rtl' : 'ltr'}>
      <Head />
      <Preview>{authMailSubject(kind, lang)}</Preview>
      <Body style={main}>
        <Container style={outer}>
          <Section style={parchment}>
            <Img src="https://samenland.app/favicon.png" width="56" height="56" alt="Samenland" style={{ margin: '0 auto 8px' }} />
            {langs.map((l, i) => {
              const t = AUTH_MAIL[l], m = t[kind]
              return (
                <Section key={l} lang={l}>
                  {i > 0 && <Hr style={line} />}
                  <Heading style={h1}>{m.subject}</Heading>
                  <Text style={rule}>❦</Text>
                  <Text style={text}>{m.body}</Text>
                  {kind === 'email_change' && oldEmail && <Text style={text}>{t.from}: <span dir="ltr">{oldEmail}</span></Text>}
                  {kind === 'email_change' && newEmail && <Text style={text}>{t.to}: <span dir="ltr">{newEmail}</span></Text>}
                  {kind === 'reauthentication' ? <Text style={code} dir="ltr">{token}</Text> : (
                    <Section style={{ textAlign: 'center', margin: '24px 0 8px' }}>
                      <Button href={url ?? ''} style={button}>{m.cta}</Button>
                    </Section>
                  )}
                  <Text style={note}>{m.note}</Text>
                  <Text style={sign}>— {t.sign}</Text>
                </Section>
              )
            })}
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

const serif = "Georgia, 'Times New Roman', serif"
const main = { backgroundColor: '#ffffff', fontFamily: serif, margin: 0, padding: '24px 0' }
const outer = { maxWidth: '520px', margin: '0 auto', padding: '0 12px' }
const parchment = {
  backgroundColor: '#f3e6c4',
  backgroundImage: 'radial-gradient(circle at 50% 40%, #f8eed4 0%, #efdcb0 70%, #e2c891 100%)',
  border: '2px solid #8a5a2b',
  borderRadius: '6px',
  boxShadow: 'inset 0 0 40px rgba(120,80,30,0.35)',
  padding: '32px 28px',
  textAlign: 'center' as const,
}
const h1 = { color: '#4a2c14', fontFamily: serif, fontSize: '24px', fontStyle: 'italic', margin: '0 0 4px' }
const rule = { color: '#8a5a2b', fontSize: '20px', margin: '0 0 12px' }
const text = { color: '#3b2a1a', fontSize: '16px', lineHeight: '1.6', margin: '0 0 12px' }
const code = { color: '#4a2c14', fontFamily: 'Courier, monospace', fontSize: '26px', fontWeight: 'bold' as const, letterSpacing: '3px', margin: '16px 0' }
const note = { color: '#6b4a2a', fontSize: '13px', lineHeight: '1.5', margin: '16px 0 0' }
const sign = { color: '#6b4a2a', fontSize: '15px', fontStyle: 'italic', margin: '16px 0 0' }
const line = { borderColor: '#8a5a2b', margin: '28px 0' }
const button = { backgroundColor: '#5b3a1e', color: '#f8eed4', borderRadius: '4px', padding: '12px 22px', fontSize: '16px', fontFamily: serif, textDecoration: 'none' }
