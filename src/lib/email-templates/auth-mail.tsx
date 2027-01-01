import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Img, Link, Preview, Section, Text } from '@react-email/components'
import { DICT, RTL, type Lang } from '@/game/i18n'
import { AUTH_MAIL, type AuthMailKind } from '@/game/lang/auth-mail'

export interface AuthMailProps {
  kind: AuthMailKind
  lang: Lang
  /** Target of the button; unused by the code mail. */
  url?: string
  /** Address the mail is about, shown so that the player knows which account is meant. */
  email?: string
  /** Code of the reauthentication mail. */
  code?: string
}

/** Every account mail (confirm address, new password, …) as a letter from Samenland, like the letters in the game. */
export const AuthMail = ({ kind, lang, url, email, code }: AuthMailProps) => {
  const m = AUTH_MAIL[lang][kind]
  return (
    <Html lang={lang} dir={RTL[lang] ? 'rtl' : 'ltr'}>
      <Head />
      <Preview>{m.body}</Preview>
      <Body style={main}>
        <Container style={outer}>
          <Section style={parchment}>
            <Img src="https://samenland.app/favicon.png" width="56" height="56" alt="Samenland" style={{ margin: '0 auto 8px' }} />
            <Heading style={h1}>{m.title}</Heading>
            <Text style={rule}>❦</Text>
            <Text style={text}>{m.body}</Text>
            {email && <Text style={address}><span dir="ltr">{email}</span></Text>}
            {m.cta && url && (
              <Section style={{ textAlign: 'center', margin: '24px 0 8px' }}>
                <Button href={url} style={button}>{m.cta}</Button>
              </Section>
            )}
            {code && <Text style={codeStyle}><span dir="ltr">{code}</span></Text>}
            <Text style={sign}>— {AUTH_MAIL[lang].sign}</Text>
          </Section>
          <Text style={footer}>{m.ignore}</Text>
          <Text style={footer}>
            <Link href="https://samenland.app" style={link}>samenland.app</Link> · {DICT[lang].tagline}
          </Text>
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
  padding: '32px 28px',
  textAlign: 'center' as const,
}
const h1 = { color: '#4a2c14', fontFamily: serif, fontSize: '26px', fontStyle: 'italic', margin: '0 0 4px' }
const rule = { color: '#8a5a2b', fontSize: '20px', margin: '0 0 12px' }
const text = { color: '#3b2a1a', fontSize: '16px', lineHeight: '1.6', margin: '0 0 12px' }
const address = { color: '#3b2a1a', fontSize: '15px', fontWeight: 'bold' as const, margin: '0 0 12px' }
const codeStyle = { color: '#4a2c14', fontFamily: "'Courier New', monospace", fontSize: '30px', fontWeight: 'bold' as const, letterSpacing: '6px', margin: '16px 0' }
const sign = { color: '#6b4a2a', fontSize: '15px', fontStyle: 'italic', margin: '16px 0 0' }
const button = { backgroundColor: '#5b3a1e', color: '#f8eed4', borderRadius: '4px', padding: '12px 22px', fontSize: '16px', fontFamily: serif, textDecoration: 'none' }
const footer = { color: '#6b5a48', fontSize: '12px', lineHeight: '1.5', textAlign: 'center' as const, margin: '14px 0 0' }
const link = { color: '#6b4a2a', textDecoration: 'underline' }
