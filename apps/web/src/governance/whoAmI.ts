/**
 * "You are..." (slice 3ai): one plain sentence per role, shown on every admin screen, so nobody
 * has to guess what they may do. Pure, so it is unit-tested; English and Urdu.
 * The Urdu lines are drafts for a native reader to check.
 */

import type { Actor } from './roles'

export interface Words {
  en: string
  ur: string
}

export interface WhoAmI {
  /** Full sentence, for screen readers: "You are the head of Registrar office". */
  title: Words
  /** The role on its own, shown as a small label: "Head of office". */
  role: Words
  /** Where the role applies, shown large: "Registrar office", a department, programmes. Null when nowhere in particular. */
  place: Words | null
  /** One short sentence: what this person does, and what they do not. */
  detail: Words
  /** Drives the colour only. */
  kind: 'admin' | 'manager' | 'head' | 'coordinator' | 'editor' | 'contributor' | 'auditor'
}

const w = (en: string, ur: string): Words => ({ en, ur })

const list = (names: string[]): string => names.join(', ')

const VOWEL = /[aeiou]/i
/**
 * "registrar" -> "Registrar", "dcst" -> "DCST", "hr" -> "HR". Offices are stored as lower-case words; a short
 * word with no vowel, or of three letters or fewer, is an abbreviation.
 */
export function officeLabel(office: string): string {
  return office
    .split(/[\s_-]+/)
    .filter((x) => x !== '')
    .map((x) =>
      x.length <= 4 && (x.length <= 3 || !VOWEL.test(x)) ? x.toUpperCase() : x[0]!.toUpperCase() + x.slice(1),
    )
    .join(' ')
}

const officePlace = (offices: string[]): Words | null => {
  if (offices.length === 0) return null
  const names = list(offices.map(officeLabel))
  return w(`${names} office`, `${names} دفتر`)
}

/**
 * @param programmeNames names of the programmes a coordinator looks after (looked up by the caller;
 *   empty when they could not be read, in which case the count is shown instead).
 * @param departmentNames names of the departments whose office the head holds (slice 3aq); when
 *   empty the office word is shown instead.
 */
export function whoAmI(
  actor: Actor,
  programmeNames: string[] = [],
  departmentNames: string[] = [],
): WhoAmI {
  if (actor.kind !== 'user') {
    return {
      kind: 'auditor',
      title: w('You are signed in', 'آپ سائن ان ہیں'),
      role: w('Signed in', 'سائن ان'),
      place: null,
      detail: w('This account cannot change anything.', 'یہ اکاؤنٹ کچھ نہیں بدل سکتا۔'),
    }
  }
  switch (actor.role) {
    case 'platformAdmin':
      return {
        kind: 'admin',
        title: w('You are the Platform Admin', 'آپ پلیٹ فارم ایڈمن ہیں'),
        role: w('Platform Admin', 'پلیٹ فارم ایڈمن'),
        place: w('Whole site', 'پوری سائٹ'),
        detail: w(
          'Publish the main pages, create departments and heads\' accounts. No one reviews you; every step is logged.',
          'مرکزی صفحات شائع کریں، شعبے اور سربراہوں کے اکاؤنٹ بنائیں۔ آپ کو کوئی نہیں جانچتا؛ ہر قدم لاگ ہوتا ہے۔',
        ),
      }
    case 'siteManager':
      return {
        kind: 'manager',
        title: w('You are a Site Manager', 'آپ سائٹ مینیجر ہیں'),
        role: w('Site Manager', 'سائٹ مینیجر'),
        place: w('Central web office', 'مرکزی ویب دفتر'),
        detail: w(
          'Review and publish content across the site, except High impact items. Another approver approves your own work.',
          'پوری سائٹ کا مواد جانچیں اور شائع کریں، سوائے "بہت اہم" آئٹمز کے۔ آپ کا اپنا کام دوسرا منظوری دہندہ منظور کرتا ہے۔',
        ),
      }
    case 'approver': {
      const dep = departmentNames.length > 0
      const place = dep ? w(list(departmentNames), list(departmentNames)) : officePlace(actor.offices)
      return {
        kind: 'head',
        title: place
          ? w(`You are the head of ${place.en}`, `آپ ${place.ur} کے سربراہ ہیں`)
          : w('You are a head, but no office is set on your account', 'آپ سربراہ ہیں، مگر آپ کے اکاؤنٹ پر کوئی دفتر مقرر نہیں'),
        role: place
          ? dep
            ? w('Head of department', 'شعبے کے سربراہ')
            : w('Head of office', 'دفتر کے سربراہ')
          : w('Head of department or office', 'شعبے یا دفتر کا سربراہ'),
        place,
        detail: w(
          'Approve and publish what your team sends. Add programmes and create your coordinators\' and editors\' accounts.',
          'اپنی ٹیم کا بھیجا ہوا منظور اور شائع کریں۔ پروگرام شامل کریں اور اپنے کوآرڈینیٹرز اور ایڈیٹرز کے اکاؤنٹ بنائیں۔',
        ),
      }
    }
    case 'editor': {
      const n = actor.programmes?.length ?? 0
      if (n > 0) {
        const names = programmeNames.length > 0 ? list(programmeNames) : null
        return {
          kind: 'coordinator',
          title: names
            ? w(`You are the coordinator of ${names}`, `آپ ${names} کے کوآرڈینیٹر ہیں`)
            : w(
                `You are a programme coordinator (${n} programme${n === 1 ? '' : 's'})`,
                `آپ پروگرام کوآرڈینیٹر ہیں (${n})`,
              ),
          role: w('Programme coordinator', 'پروگرام کوآرڈینیٹر'),
          place: names
            ? w(names, names)
            : w(`${n} programme${n === 1 ? '' : 's'}`, `${n} پروگرام`),
          detail: w(
            'Write drafts for your programme page and send them to your head. Publish once your head approves and verifies.',
            'اپنے پروگرام کے صفحے کے مسودے لکھیں اور سربراہ کو بھیجیں۔ سربراہ کے منظور اور تصدیق کرنے کے بعد آپ شائع کریں۔',
          ),
        }
      }
      const place = officePlace(actor.offices)
      return {
        kind: 'editor',
        title: place ? w(`You are an Editor of ${place.en}`, `آپ ${place.ur} کے ایڈیٹر ہیں`) : w('You are an Editor', 'آپ ایڈیٹر ہیں'),
        role: w('Editor', 'ایڈیٹر'),
        place,
        detail: w(
          'Write drafts and send them to your head of office for approval. You cannot publish.',
          'مسودے لکھیں اور منظوری کے لیے دفتر کے سربراہ کو بھیجیں۔ آپ شائع نہیں کر سکتے۔',
        ),
      }
    }
    case 'contributor':
      return {
        kind: 'contributor',
        title: w('You are a Contributor', 'آپ معاون ہیں'),
        role: w('Contributor', 'معاون'),
        place: officePlace(actor.offices),
        detail: w(
          'Write drafts only. An editor of your office sends them for review.',
          'صرف مسودے لکھیں۔ آپ کے دفتر کا ایڈیٹر انہیں جائزے کے لیے بھیجتا ہے۔',
        ),
      }
    default:
      return {
        kind: 'auditor',
        title: w('You are an Auditor', 'آپ آڈیٹر ہیں'),
        role: w('Auditor', 'آڈیٹر'),
        place: w('Read only', 'صرف پڑھنے کے لیے'),
        detail: w(
          'Read everything, including the audit log. You cannot change anything.',
          'آڈٹ لاگ سمیت سب کچھ پڑھیں۔ آپ کچھ بدل نہیں سکتے۔',
        ),
      }
  }
}
