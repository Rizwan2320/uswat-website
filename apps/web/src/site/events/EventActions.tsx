import { T } from '../components/I18n'
import { googleCalendarUrl, type CalendarEvent } from './calendar'
import EventCountdown from './EventCountdown'
import styles from './EventActions.module.css'

/* The countdown and the two Add to calendar buttons on an event page. The buttons go once the event has ended, in the browser too. */
export default function EventActions({ event, endISO, slug, now }: { event: CalendarEvent; endISO: string | null; slug: string; now: Date }) {
  return (
    <div className={styles.box}>
      <EventCountdown startISO={event.startISO} endISO={endISO} serverNowISO={now.toISOString()}>
        <p className={styles.actions}>
          <a className={styles.button} href={googleCalendarUrl(event)} rel="noopener noreferrer" target="_blank">
            <T k="Add to Google Calendar" />
          </a>
          <a className={styles.button} href={`/events/${encodeURIComponent(slug)}/calendar.ics`} download>
            <T k="Download calendar file (.ics)" />
          </a>
        </p>
      </EventCountdown>
    </div>
  )
}
