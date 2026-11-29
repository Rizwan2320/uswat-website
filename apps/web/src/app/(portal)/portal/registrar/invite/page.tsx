import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { COPY } from '@/modules/portal/copy'
import { CancelButton, InviteForm } from '@/modules/portal/registrar/InviteForm'
import { inviteService } from '@/modules/portal/registrar/wiring'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.registrar.invite.title }

const C = COPY.registrar
const I = C.invite

export default async function InvitePage() {
  const { email, fresh } = await requirePortalPage('/portal/registrar')
  const r = await inviteService('/portal/registrar').list()
  if (!r.ok) {
    // Not a Registrar looks the same as a page that does not exist.
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  const listed = await inviteService('/portal/registrar').departments()
  const when = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
  return (
    <Shell email={email} wide>
      <p><Link className="portal-link" href="/portal/registrar">{I.back}</Link></p>
      <h1>{I.title} <span className="portal-sample">{C.sampleBadge}</span></h1>
      <p>{I.intro}</p>
      <InviteForm fresh={fresh} departments={listed.ok ? listed.options : []} />
      <section aria-labelledby="invites-title">
        <h2 id="invites-title">{I.listTitle}</h2>
        {r.items.length === 0 ? (
          <p data-testid="invites-none">{I.listNone}</p>
        ) : (
          <ul className="portal-rows" data-testid="invites">
            {r.items.map((i) => (
              <li key={i.id} data-testid="invite-row">
                <strong>{i.name}</strong> <span className="hint">{i.email}</span> · {I.colRecord}: <code>{i.recordRef}</code> · <span data-testid="invite-state">{I.states[i.state]}</span> ·{' '}
                {i.delivery ? I.how[i.delivery] : I.howNone} <time dateTime={new Date(i.createdAt).toISOString()}>({when.format(new Date(i.createdAt))} UTC)</time>{' '}
                {i.state === 'open' ? <CancelButton id={i.id} fresh={fresh} /> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  )
}
