/**
 * Urdu for field labels, descriptions, select options, tab names, collection and global names and
 * menu groups (slice 3r, docs/briefs/p3r-urdu-labels.md).
 *
 * One file on purpose: a native-speaking reviewer reads and corrects this file, not twenty collection
 * files. The key is the exact English text on the screen; `urduLabels` (urLabels.ts) wraps a matching
 * string as `{ en, ur }`. English never changes. A string with no entry stays English; it is never a
 * raw key.
 *
 * EVERY VALUE BELOW IS A DRAFT written by the assistant. No native speaker has read it yet. Words
 * already chosen for the Ownership and approval panel (fields.ts) are reused so one idea has one word:
 * مرحلہ = stage, مدیر = editor, شائع = published, ذمہ دار دفتر = owner office.
 * ADR-0008: unreviewed Urdu must not pass as final; the picker says "draft translation".
 */

/** English text -> Urdu draft. Keys are copied from the built config by `tests/int/urdu.coverage.int.spec.ts`. */
export const URDU_WORDS: Readonly<Record<string, string>> = {
  // --- People: faculty portal profile fields (bridge stage 2). Draft Urdu, same status as the rest of this file.
  'Research interests': 'تحقیقی دلچسپیاں',
  'Short keywords, one per row. Written by the person in the faculty portal.': 'مختصر کلیدی الفاظ، ہر قطار میں ایک۔ متعلقہ شخص فیکلٹی پورٹل میں لکھتا ہے۔',
  'Research Interest': 'تحقیقی دلچسپی',
  'Research Interests': 'تحقیقی دلچسپیاں',
  Keyword: 'کلیدی لفظ',
  'Office location': 'دفتر کا مقام',
  'ORCID number': 'اورکِڈ نمبر',
  'Like 0000-0002-1825-0097. The faculty portal checks the last character.': 'مثال: 0000-0002-1825-0097۔ فیکلٹی پورٹل آخری حرف کی جانچ کرتا ہے۔',
  'Google Scholar link': 'گوگل اسکالر کا لنک',
  'Journal or venue': 'جریدہ یا مقام',
  'Kind of work': 'کام کی قسم',
  'Department and programme': 'شعبہ اور پروگرام',
  'Journal article': 'جریدے کا مقالہ',
  'Conference paper': 'کانفرنس کا مقالہ',
  'Book chapter': 'کتاب کا باب',
  'Thesis supervised': 'زیر نگرانی مقالہ',
  Report: 'رپورٹ',
  Patent: 'پیٹنٹ',
  Other: 'دیگر',
  'Featured by the person': 'شخص کی طرف سے نمایاں',
  // --- Names of content types and menu groups
  Page: 'صفحہ',
  Pages: 'صفحات',
  Post: 'پوسٹ',
  Posts: 'پوسٹس',
  Notice: 'نوٹس',
  Notices: 'نوٹسز',
  Event: 'تقریب',
  Events: 'تقریبات',
  Job: 'ملازمت',
  Jobs: 'ملازمتیں',
  Tender: 'ٹینڈر',
  Tenders: 'ٹینڈرز',
  'Merit list': 'میرٹ فہرست',
  'Merit lists': 'میرٹ فہرستیں',
  Category: 'زمرہ',
  Categories: 'زمرے',
  'Article tag': 'مضمون کا ٹیگ',
  'Article tags': 'مضمون کے ٹیگز',
  Tags: 'ٹیگز',
  Media: 'میڈیا',
  Department: 'شعبہ',
  Departments: 'شعبہ جات',
  'Faculty group': 'فیکلٹی گروپ',
  'Faculty groups': 'فیکلٹی گروپس',
  Office: 'دفتر',
  Offices: 'دفاتر',
  Campus: 'کیمپس',
  Campuses: 'کیمپس',
  'Affiliated college': 'الحاق شدہ کالج',
  'Affiliated colleges': 'الحاق شدہ کالجز',
  Person: 'فرد',
  People: 'افراد',
  'Directory entry': 'ڈائریکٹری اندراج',
  'Contact directory': 'رابطہ ڈائریکٹری',
  User: 'صارف',
  Users: 'صارفین',
  'Audit entry': 'آڈٹ اندراج',
  'Audit log': 'آڈٹ لاگ',
  Redirect: 'ری ڈائریکٹ',
  Redirects: 'ری ڈائریکٹس',
  Form: 'فارم',
  Forms: 'فارمز',
  'Form Submission': 'جمع کرائی گئی فارم',
  'Form Submissions': 'جمع کرائی گئی فارمیں',
  'Search Result': 'تلاش کا نتیجہ',
  'Search Results': 'تلاش کے نتائج',
  Header: 'ہیڈر',
  Footer: 'فوٹر',
  Content: 'مواد',
  Announcements: 'اعلانات',
  Admissions: 'داخلے',
  Organisation: 'تنظیم',
  Administration: 'انتظامیہ',
  'Whole Site': 'پوری سائٹ',

  // --- Common field labels
  Title: 'عنوان',
  Name: 'نام',
  Type: 'قسم',
  Status: 'حیثیت',
  Language: 'زبان',
  Description: 'تفصیل',
  Summary: 'خلاصہ',
  Overview: 'خلاصہ',
  Details: 'تفصیلات',
  Text: 'متن',
  Message: 'پیغام',
  Image: 'تصویر',
  Photo: 'تصویر (فوٹو)',
  Caption: 'کیپشن',
  Preview: 'پیش منظر',
  Label: 'لیبل',
  Number: 'نمبر',
  Level: 'سطح',
  Duration: 'دورانیہ',
  Group: 'گروپ',
  Section: 'حصہ',
  Parent: 'بالائی درجہ',
  Priority: 'ترجیح',
  Field: 'خانہ',
  Value: 'قدر',
  Slug: 'ایڈریس کا حصہ',
  Address: 'پتہ',
  Email: 'ای میل',
  Emails: 'ای میلز',
  Phone: 'فون نمبر',
  Phones: 'فون نمبرز',
  Hours: 'اوقاتِ کار',
  'Web address': 'ویب ایڈریس',

  // --- Pages and layout blocks
  Hero: 'مرکزی حصہ',
  Links: 'لنکس',
  Link: 'لنک',
  'Link to': 'لنک کی منزل',
  'A page on this site': 'اس سائٹ کا ایک صفحہ',
  'Open in new tab': 'نئے ٹیب میں کھولیں',
  'Document to link to': 'جس دستاویز سے لنک کرنا ہے',
  'Link text': 'لنک کا متن',
  'Add a link': 'لنک شامل کریں',
  Appearance: 'ظاہری شکل',
  'Choose how the link should be rendered.': 'منتخب کریں کہ لنک کیسے دکھایا جائے۔',
  Default: 'ڈیفالٹ',
  Outline: 'آؤٹ لائن',
  None: 'کوئی نہیں',
  'High Impact': 'زیادہ اثر',
  'Medium Impact': 'درمیانہ اثر',
  'Low Impact': 'کم اثر',
  Layout: 'ترتیب',
  Layouts: 'ترتیبیں',
  'Call to Action': 'عمل کی دعوت',
  'Calls to Action': 'عمل کی دعوتیں',
  Contents: 'مشمولات',
  Columns: 'کالم',
  Column: 'کالم',
  Size: 'سائز',
  'One Third': 'ایک تہائی',
  Half: 'آدھا',
  'Two Thirds': 'دو تہائی',
  Full: 'مکمل',
  'Media Block': 'میڈیا بلاک',
  'Media Blocks': 'میڈیا بلاکس',
  Archive: 'آرکائیو',
  Archives: 'آرکائیوز',
  'Form Block': 'فارم بلاک',
  'Form Blocks': 'فارم بلاکس',
  Introduction: 'تعارف',
  'Add an introduction': 'تعارف شامل کریں',
  'Choose items': 'آئٹمز چنیں',
  'Everything in a collection': 'مجموعے کی ہر چیز',
  'Choose items by hand': 'آئٹمز خود چنیں',
  'What to list': 'کیا دکھانا ہے',
  'Only these categories': 'صرف یہ زمرے',
  'How many to show': 'کتنے دکھانے ہیں',
  'Items to show': 'دکھانے کے آئٹمز',
  Breadcrumbs: 'راستہ',
  Breadcrumb: 'راستے کی کڑی',
  'Nav Items': 'مینو آئٹمز',
  'Nav Item': 'مینو آئٹم',

  // --- Search, sharing, address
  'Search and sharing': 'تلاش اور شیئرنگ',
  'Picture when shared': 'شیئر کرتے وقت تصویر',
  'Shown when the page is shared. JPEG, PNG, WebP or AVIF, up to 8 MB. Like any image it needs alt text and a recorded permission to use.':
    'صفحہ شیئر ہونے پر دکھائی جاتی ہے۔ JPEG، PNG، WebP یا AVIF، زیادہ سے زیادہ 8 MB۔ ہر تصویر کی طرح اس کے لیے متبادل متن اور استعمال کی درج شدہ اجازت ضروری ہے۔',
  'Shown when the page is shared. Needs alt text and recorded rights, like any image.':
    'صفحہ شیئر ہونے پر دکھائی جاتی ہے۔ ہر تصویر کی طرح اس کے لیے متبادل متن اور درج شدہ حقوق ضروری ہیں۔',
  'How this appears in search results and when shared. Leave blank to use the title and excerpt.':
    'یہ تلاش کے نتائج میں اور شیئر کرتے وقت کیسے نظر آئے گا۔ عنوان اور خلاصہ استعمال کرنے کے لیے خالی چھوڑیں۔',
  'Up to 70 characters.': 'زیادہ سے زیادہ 70 حروف۔',
  'One or two sentences, up to 170 characters.': 'ایک یا دو جملے، زیادہ سے زیادہ 170 حروف۔',
  'Make the address from the title': 'عنوان سے ایڈریس بنائیں',
  'Leave ticked and the address follows the title. Untick it to type your own.':
    'نشان لگا رہنے دیں تو ایڈریس عنوان کے مطابق بنتا ہے۔ اپنا لکھنے کے لیے نشان ہٹا دیں۔',
  'Web address ending': 'ویب ایڈریس کا آخری حصہ',
  'The last part of this page’s web address, for example "admission-notice". Use lower-case words joined by dashes.':
    'اس صفحے کے ویب ایڈریس کا آخری حصہ، مثلاً "admission-notice"۔ چھوٹے حروف کے الفاظ ڈیش سے جوڑ کر لکھیں۔',
  'Address on the old site': 'پرانی سائٹ پر ایڈریس',
  'The address of the page on the old site. Used to match records on re-import and to redirect.':
    'پرانی سائٹ پر صفحے کا ایڈریس۔ دوبارہ درآمد پر ریکارڈ ملانے اور ری ڈائریکٹ کے لیے استعمال ہوتا ہے۔',
  'Old menu label': 'پرانے مینو کا لیبل',
  'The label on the old site menu. Used to match records on re-import.':
    'پرانی سائٹ کے مینو پر لیبل۔ دوبارہ درآمد پر ریکارڈ ملانے کے لیے استعمال ہوتا ہے۔',
  'You will need to rebuild the website when changing this field.':
    'اس خانے کو بدلنے پر ویب سائٹ دوبارہ بنانی ہوگی۔',

  // --- Posts, notices, events
  'Date shown to readers': 'قارئین کو دکھائی جانے والی تاریخ',
  'The date printed on the page. It does not publish it; use "Go live on" under Ownership and approval for that.':
    'صفحے پر چھپی تاریخ۔ یہ اسے شائع نہیں کرتی؛ اس کے لیے "ملکیت اور منظوری" کے تحت "شائع ہونے کی تاریخ" استعمال کریں۔',
  'The date printed on the post. It does not publish it; use "Go live on" under Ownership and approval for that.':
    'پوسٹ پر چھپی تاریخ۔ یہ اسے شائع نہیں کرتی؛ اس کے لیے "ملکیت اور منظوری" کے تحت "شائع ہونے کی تاریخ" استعمال کریں۔',
  'The date printed on the item. It does not publish it; use "Go live on" under Ownership and approval for that.':
    'آئٹم پر چھپی تاریخ۔ یہ اسے شائع نہیں کرتی؛ اس کے لیے "ملکیت اور منظوری" کے تحت "شائع ہونے کی تاریخ" استعمال کریں۔',
  'Main image': 'مرکزی تصویر',
  'The large picture at the top. It needs alt text in the media library.':
    'اوپر کی بڑی تصویر۔ میڈیا لائبریری میں اس کے لیے متبادل متن ضروری ہے۔',
  'Related posts': 'متعلقہ پوسٹس',
  'Other posts readers may want next.': 'دیگر پوسٹس جو قارئین اگلی بار پڑھنا چاہیں۔',
  'Secondary topics. The first category is the main type; other old categories become tags.':
    'ذیلی موضوعات۔ پہلا زمرہ بنیادی قسم ہے؛ پرانی سائٹ کے باقی زمرے ٹیگز بن جاتے ہیں۔',
  Authors: 'مصنفین',
  'Short summary': 'مختصر خلاصہ',
  'One or two sentences shown in lists.': 'ایک یا دو جملے جو فہرستوں میں دکھائے جاتے ہیں۔',
  'Main text': 'بنیادی متن',
  'The headline readers see.': 'سرخی جو قارئین دیکھتے ہیں۔',
  'Text status': 'متن کی حالت',
  'Full text': 'مکمل متن',
  'Placeholder (text still to be added)': 'عارضی جگہ (متن بعد میں شامل ہوگا)',
  Attachments: 'منسلکات',
  Attachment: 'منسلک فائل',
  'PDFs and other files, added as links.': 'PDF اور دوسری فائلیں، لنک کی صورت میں شامل۔',
  'PDFs and other files, as links.': 'PDF اور دوسری فائلیں، لنک کی صورت میں۔',
  'Say what the file is, for example "Fee schedule 2026 (PDF)".':
    'بتائیں کہ فائل کیا ہے، مثلاً "Fee schedule 2026 (PDF)"۔',
  'Say what the file is, for example "Prospectus 2026 (PDF)".':
    'بتائیں کہ فائل کیا ہے، مثلاً "Prospectus 2026 (PDF)"۔',
  'Say what the file is, for example "BS Computer Science, Fall 2026 (PDF)".':
    'بتائیں کہ فائل کیا ہے، مثلاً "BS Computer Science, Fall 2026 (PDF)"۔',
  'Where the file is, starting with https://': 'فائل کہاں ہے، https:// سے شروع کریں۔',
  'Where the PDF is, starting with https://': 'PDF کہاں ہے، https:// سے شروع کریں۔',
  Starts: 'آغاز',
  Venue: 'مقام',
  Documents: 'دستاویزات',
  Document: 'دستاویز',
  'The PDF lists, as links.': 'PDF فہرستیں، لنک کی صورت میں۔',
  'Admission cycle': 'داخلے کا سیشن',
  'For example "Fall 2026".': 'مثلاً "Fall 2026"۔',

  // --- Media
  'Alt text (describes the picture)': 'متبادل متن (تصویر کی وضاحت)',
  'Describe what the image shows, for people who cannot see it. Required when a person uploads. Images brought in by the importer start empty and appear in the needs-alt list.':
    'بتائیں کہ تصویر میں کیا ہے، ان لوگوں کے لیے جو اسے دیکھ نہیں سکتے۔ اپ لوڈ کرتے وقت ضروری ہے۔ امپورٹر سے آنے والی تصاویر خالی شروع ہوتی ہیں اور "متبادل متن درکار" فہرست میں نظر آتی ہیں۔',
  'Photo credit': 'تصویر کا حوالہ',
  'Photographer or source line shown with the image.':
    'فوٹوگرافر یا ماخذ کی سطر جو تصویر کے ساتھ دکھائی جاتی ہے۔',
  'Permission to use': 'استعمال کی اجازت',
  'An image with unknown rights cannot appear on a published page. Only an approver or administrator can change this.':
    'جس تصویر کے حقوق نامعلوم ہوں وہ شائع شدہ صفحے پر نہیں آ سکتی۔ اسے صرف منظور کنندہ یا ایڈمنسٹریٹر بدل سکتا ہے۔',
  'Owned by the university': 'جامعہ کی ملکیت',
  'Permission granted': 'اجازت مل چکی ہے',
  'Permission pending (demo only)': 'اجازت زیرِ التوا (صرف نمائش کے لیے)',
  Licensed: 'لائسنس یافتہ',
  Unknown: 'نامعلوم',
  'Where the file came from (web address)': 'فائل کہاں سے آئی (ویب ایڈریس)',
  'Where the file came from (a URL or a named document).':
    'فائل کہاں سے آئی (ویب ایڈریس یا کسی دستاویز کا نام)۔',
  'Page it was found on': 'جس صفحے پر ملی',
  'The page the image was found on, if it was imported.':
    'وہ صفحہ جہاں تصویر ملی، اگر درآمد کی گئی ہو۔',
  'File fingerprint': 'فائل کی شناختی چھاپ',
  'Made automatically from the file. It stops the same picture being uploaded twice.':
    'فائل سے خود بخود بنتی ہے۔ اس سے ایک ہی تصویر دو بار اپ لوڈ نہیں ہو سکتی۔',

  // --- Users and roles
  Role: 'کردار',
  'The first account ever created becomes platform admin. A head of a department or office may set Programme coordinator or Contributor for their own team.':
    'سب سے پہلا بننے والا اکاؤنٹ خود بخود پلیٹ فارم ایڈمن بن جاتا ہے۔ شعبے یا دفتر کا سربراہ اپنی ٹیم کے لیے پروگرام کوآرڈینیٹر یا کنٹری بیوٹر مقرر کر سکتا ہے۔',
  'Platform Admin (IT Directorate)': 'پلیٹ فارم ایڈمن (آئی ٹی ڈائریکٹوریٹ)',
  'Site Manager (central web office)': 'سائٹ مینیجر (مرکزی ویب دفتر)',
  'Head of department or office': 'شعبے یا دفتر کا سربراہ',
  'Programme coordinator': 'پروگرام کوآرڈینیٹر',
  'Contributor (any staff, drafts only)': 'معاون (کوئی بھی عملہ، صرف مسودے)',
  'Auditor (read only)': 'آڈیٹر (صرف پڑھنے کے لیے)',
  "Offices this person works for (matched against a record's owner office). Stored lower-case. A head of an office can add or take away only their own offices.":
    'وہ دفاتر جن کے لیے یہ شخص کام کرتا ہے (ریکارڈ کے ذمہ دار دفتر سے ملائے جاتے ہیں)۔ چھوٹے حروف میں محفوظ ہوتے ہیں۔ دفتر کا سربراہ صرف اپنے دفاتر شامل یا ختم کر سکتا ہے۔',

  // --- Organisation, academics, people, directory
  'A landscape photograph at least 1600 pixels wide and under 4 MB. It needs alt text and a recorded rights status in the Media library before you can publish.':
    'کم از کم 1600 پکسل چوڑی اور 4 ایم بی سے کم افقی تصویر۔ شائع کرنے سے پہلے میڈیا لائبریری میں اس کا متبادل متن اور حقوق کی حیثیت درج ہونی چاہیے۔',
  'A page on this site, starting with / (for example /academics), or a full address starting with https://':
    'اس سائٹ کا کوئی صفحہ، جو / سے شروع ہو (مثلاً /academics)، یا https:// سے شروع ہونے والا مکمل پتہ۔',
  'After the number': 'عدد کے بعد',
  Badge: 'بیج',
  Book: 'کتاب',
  'Button text': 'بٹن کا متن',
  Calendar: 'کیلنڈر',
  'Checked on': 'تصدیق کی تاریخ',
  'First button': 'پہلا بٹن',
  'For example + . Optional.': 'مثلاً +۔ اختیاری۔',
  'Goes to': 'کہاں لے جاتا ہے',
  'Graduation cap': 'گریجویشن ٹوپی',
  'Home page content': 'ہوم پیج کا مواد',
  Icon: 'آئیکن',
  'Optional. A small picture beside the button text.':
    'اختیاری۔ بٹن کے متن کے ساتھ ایک چھوٹی تصویر۔',
  Photograph: 'تصویر',
  'Second button': 'دوسرا بٹن',
  Slide: 'سلائیڈ',
  Slides: 'سلائیڈز',
  Statistic: 'شماریاتی عدد',
  Statistics: 'اعداد و شمار',
  'The figures in the statistics bar. 3 to 6. Every figure needs a source and the date it was checked, or must be ticked as a sample.':
    'اعداد و شمار کی پٹی میں دکھائے جانے والے اعداد۔ 3 سے 6۔ ہر عدد کا ماخذ اور تصدیق کی تاریخ درج ہونی چاہیے، یا اسے نمونہ کے طور پر نشان زد کیا جائے۔',
  'The photographs at the top of the home page, in this order. Each photograph shows with its two buttons. 3 to 8 slides, or none to keep the standard photographs.':
    'ہوم پیج کے اوپر دکھائی جانے والی تصاویر، اسی ترتیب سے۔ ہر تصویر کے ساتھ اس کے دو بٹن نظر آتے ہیں۔ 3 سے 8 سلائیڈز، یا کوئی نہیں تاکہ معیاری تصاویر برقرار رہیں۔',
  'Admissions banner': 'داخلہ بینر',
  'Vice Chancellor’s message': 'وائس چانسلر کا پیغام',
  'Job title': 'عہدہ',
  'Opening shown on the page': 'صفحے پر دکھایا جانے والا ابتدائی حصہ',
  'Full message': 'مکمل پیغام',
  'Closing words': 'اختتامی کلمات',
  'The green bar under the statistics. It counts down by itself: "Opens soon" before the first day, "Admissions Open, closes in N days" until the last day has passed, then "Closed" with the message below. Leave a field empty to keep the standard text.':
    'اعداد و شمار کے نیچے سبز پٹی۔ یہ خود بخود گنتی کرتی ہے: پہلے دن سے پہلے "جلد شروع"، آخری دن گزرنے تک "داخلے جاری ہیں، اتنے دن باقی"، پھر نیچے دیے گئے پیغام کے ساتھ "بند"۔ معیاری متن رکھنے کے لیے خانہ خالی چھوڑ دیں۔',
  'First day to apply': 'درخواست دینے کا پہلا دن',
  'Optional. Before this day (Pakistan time) the bar says "Opens soon" with the number of days left. Leave empty if applications are already open.':
    'اختیاری۔ اس دن (پاکستانی وقت) سے پہلے پٹی "جلد شروع" اور باقی دنوں کی تعداد دکھاتی ہے۔ اگر درخواستیں پہلے ہی کھلی ہیں تو خالی چھوڑ دیں۔',
  Intake: 'داخلہ سیشن',
  'For example: Fall 2026.': 'مثال کے طور پر: فال 2026۔',
  'Last day to apply': 'درخواست دینے کی آخری تاریخ',
  'The bar says Open until the end of this day (Pakistan time) and Closed after it. Empty means Closed.':
    'پٹی اس دن کے اختتام (پاکستانی وقت) تک "جاری" اور اس کے بعد "بند" دکھاتی ہے۔ خالی کا مطلب بند ہے۔',
  'Apply Online link': 'آن لائن درخواست کا لنک',
  'Where the button goes while admissions are open.':
    'داخلے جاری ہونے کے دوران بٹن جہاں لے جاتا ہے۔',
  'Link while closed': 'بند ہونے کی صورت میں لنک',
  'Where the "View Admissions" button goes while admissions are closed.':
    'داخلے بند ہونے کے دوران "داخلے دیکھیں" بٹن جہاں لے جاتا ہے۔',
  'Message while closed': 'بند ہونے کی صورت میں پیغام',
  'Middle heading': 'درمیانی عنوان',
  'Shown above Undergraduate · Graduate · Postgraduate.':
    'انڈرگریجویٹ · گریجویٹ · پوسٹ گریجویٹ کے اوپر دکھایا جاتا ہے۔',
  'Portal cards': 'پورٹل کارڈز',
  'The cards under "University Portals and Services", in this order. 3 to 8 cards, or none to keep the standard cards.':
    '"یونیورسٹی پورٹلز اور خدمات" کے نیچے کارڈز، اسی ترتیب سے۔ 3 سے 8 کارڈز، یا کوئی نہیں تاکہ معیاری کارڈز برقرار رہیں۔',
  Card: 'کارڈ',
  Cards: 'کارڈز',
  'One line under the title': 'عنوان کے نیچے ایک سطر',
  Colours: 'رنگ',
  Green: 'سبز',
  Yellow: 'پیلا',
  Maroon: 'عنابی',
  'Change the colours of the home page only. Leave a colour empty to keep the standard one. The darker and lighter shades are worked out for you.':
    'صرف ہوم پیج کے رنگ بدلیں۔ معیاری رنگ رکھنے کے لیے خانہ خالی چھوڑ دیں۔ گہرے اور ہلکے شیڈ خود بخود بن جاتے ہیں۔',
  'The deep green: headings, the top bar, the footer and the page text.':
    'گہرا سبز: سرخیاں، اوپر کی پٹی، فوٹر اور صفحے کا متن۔',
  'The gold: buttons, highlights and the accent words on green.':
    'سنہری پیلا: بٹن، نمایاں حصے اور سبز پر نمایاں الفاظ۔',
  'The crest maroon: the Apply button, dates and small accents. Use a dark colour.':
    'نشان کا عنابی رنگ: درخواست کا بٹن، تاریخیں اور چھوٹے نمایاں حصے۔ گہرا رنگ استعمال کریں۔',
  Background: 'پس منظر',
  'The light page background (standard: warm ivory) and the slightly darker tint of the alternating sections. White cards and the menu bar keep their own colour. Pick a light colour; text on green keeps the same colour.':
    'صفحے کا ہلکا پس منظر (معیاری: گرم آئیوری) اور باری باری آنے والے حصوں کا ذرا گہرا رنگ۔ سفید کارڈ اور مینو پٹی اپنا رنگ رکھتے ہیں۔ ہلکا رنگ چنیں؛ سبز پر لکھا متن بھی یہی رنگ لیتا ہے۔',
  'Change the colours of this page only. Leave a colour empty to keep the standard one. The darker and lighter shades are worked out for you. The menu bar and the footer of the site keep their usual colours.':
    'صرف اسی صفحے کے رنگ بدلیں۔ معیاری رنگ رکھنے کے لیے خانہ خالی چھوڑ دیں۔ گہرے اور ہلکے شیڈ خود بخود بن جاتے ہیں۔ سائٹ کی مینو پٹی اور فوٹر اپنے معمول کے رنگ رکھتے ہیں۔',
  'The deep green: headings, the banner at the top of the page and the page text.':
    'گہرا سبز: سرخیاں، صفحے کے اوپر کا بینر اور صفحے کا متن۔',
  'The crest maroon: dates and small accents. Use a dark colour.':
    'نشان کا عنابی رنگ: تاریخیں اور چھوٹے نمایاں حصے۔ گہرا رنگ استعمال کریں۔',
  'The light page background (standard: warm ivory) and the slightly darker tint of the alternating sections. Pick a light colour; text on green keeps the same colour.':
    'صفحے کا ہلکا پس منظر (معیاری: گرم آئیوری) اور باری باری آنے والے حصوں کا ذرا گہرا رنگ۔ ہلکا رنگ چنیں؛ سبز پر لکھا متن بھی یہی رنگ لیتا ہے۔',
  'The white cards on this page: the numbers, the head and coordinator cards, the programme and course cards, the questions and the alumni cards. Text on them stays dark green, so pick a light colour.':
    'اس صفحے کے سفید کارڈ: اعداد، سربراہ اور کوآرڈینیٹر کے کارڈ، پروگرام اور کورس کے کارڈ، سوالات اور سابق طلبہ کے کارڈ۔ ان پر لکھا متن گہرا سبز رہتا ہے، اس لیے ہلکا رنگ چنیں۔',
  'The white cards on the home page: the numbers strip, the portal cards, the news, notices, jobs and tenders cards, the news and events cards and the alumni cards. Text on them stays dark green, so pick a light colour.':
    'ہوم صفحے کے سفید کارڈ: اعداد کی پٹی، پورٹل کارڈ، خبروں، نوٹسز، ملازمتوں اور ٹینڈرز کے کارڈ، خبروں اور تقریبات کے کارڈ اور سابق طلبہ کے کارڈ۔ ان پر لکھا متن گہرا سبز رہتا ہے، اس لیے ہلکا رنگ چنیں۔',
  'The Vice Chancellor’s section on the home page and the full message in the window that opens from "Read Full Message". Leave a field empty to keep the standard text or photograph.':
    'ہوم پیج پر وائس چانسلر کا حصہ اور "مکمل پیغام پڑھیں" سے کھلنے والی کھڑکی میں پورا پیغام۔ معیاری متن یا تصویر رکھنے کے لیے خانہ خالی چھوڑ دیں۔',
  'For example: Prof. Dr. Husnul Amin.': 'مثال: پروفیسر ڈاکٹر حسنُ الامین۔',
  'For example: Vice Chancellor, University of Swat.': 'مثال: وائس چانسلر، یونیورسٹی آف سوات۔',
  'A portrait cut out from its background (PNG or WebP with a transparent background) looks best on the home page. It needs alt text and a recorded rights status in the Media library before you can publish. Leave it empty to keep the standard photograph.':
    'پس منظر سے الگ کیا ہوا پورٹریٹ (شفاف پس منظر والی PNG یا WebP) ہوم پیج پر بہترین لگتا ہے۔ شائع کرنے سے پہلے میڈیا لائبریری میں اس کا متبادل متن اور حقوق کی حیثیت درج ہونا ضروری ہے۔ معیاری تصویر رکھنے کے لیے خالی چھوڑ دیں۔',
  'The short passage in quotation marks next to the photograph. Usually the first lines of the message.':
    'تصویر کے ساتھ واوین میں مختصر اقتباس۔ عموماً پیغام کی ابتدائی سطریں۔',
  'The full message, one paragraph per row, in order. Leave it empty to keep the standard full message.':
    'پورا پیغام، ہر سطر میں ایک پیراگراف، ترتیب سے۔ معیاری پیغام رکھنے کے لیے خالی چھوڑ دیں۔',
  'Shown above the name at the end. For example: With best regards,':
    'آخر میں نام کے اوپر دکھایا جاتا ہے۔ مثال: نیک تمناؤں کے ساتھ،',
  'Headline text': 'سرخی کا متن',
  'The words beside the photographs at the top of the home page. Leave a field empty to keep the standard words.':
    'ہوم پیج کے اوپر تصاویر کے ساتھ دکھائے جانے والے الفاظ۔ معیاری الفاظ رکھنے کے لیے خانہ خالی چھوڑ دیں۔',
  'Small line above the headline': 'سرخی کے اوپر چھوٹی سطر',
  'Capital letters work best. For example: UNIVERSITY OF SWAT.': 'بڑے حروف بہتر لگتے ہیں۔ مثال: UNIVERSITY OF SWAT۔',
  'Headline, first line': 'سرخی، پہلی سطر',
  'For example: Aspiring for': 'مثال: Aspiring for',
  'Headline, second line': 'سرخی، دوسری سطر',
  'For example: Quality Education': 'مثال: Quality Education',
  'Headline, third line': 'سرخی، تیسری سطر',
  'The words before the highlighted word. For example: with': 'نمایاں لفظ سے پہلے کے الفاظ۔ مثال: with',
  'Highlighted word': 'نمایاں لفظ',
  'Shown in the gold colour at the end of the third line. For example: Relevance':
    'تیسری سطر کے آخر میں سنہری رنگ میں دکھایا جاتا ہے۔ مثال: Relevance',
  'Sentence under the headline': 'سرخی کے نیچے جملہ',
  'Top bar': 'اوپر کی پٹی',
  'The thin dark green bar at the top of every page. Leave a field empty to keep the standard text or link.': 'ہر صفحے کے اوپر پتلی گہری سبز پٹی۔ معیاری متن یا لنک رکھنے کے لیے خانہ خالی چھوڑ دیں۔',
  'Place': 'مقام',
  'For example: Swat, Khyber Pakhtunkhwa, Pakistan.': 'مثال: سوات، خیبر پختونخوا، پاکستان۔',
  'Line beside the place': 'مقام کے ساتھ سطر',
  'For example: Established in 2010.': 'مثال: 2010 میں قائم ہوئی۔',
  'Student Portal link': 'اسٹوڈنٹ پورٹل کا لنک',
  'Where the Student Portal link in the bar goes.': 'پٹی میں اسٹوڈنٹ پورٹل کا لنک کہاں جاتا ہے۔',
  'Faculty Portal link': 'فیکلٹی پورٹل کا لنک',
  'Where the Faculty Portal link in the bar goes.': 'پٹی میں فیکلٹی پورٹل کا لنک کہاں جاتا ہے۔',
  'The dark green footer at the bottom of every page. Leave a field empty to keep the standard text or link. An address you enter here no longer carries the Sample tag.': 'ہر صفحے کے نیچے گہرا سبز فوٹر۔ معیاری متن یا لنک رکھنے کے لیے خانہ خالی چھوڑ دیں۔ یہاں درج کیے گئے پتے پر نمونہ کا نشان نہیں لگتا۔',
  'Line under the university name': 'جامعہ کے نام کے نیچے سطر',
  'For example: C.T. Road, Odigram, Swat, Khyber Pakhtunkhwa, Pakistan.': 'مثال: سی ٹی روڈ، اوڈیگرام، سوات، خیبر پختونخوا، پاکستان۔',
  'Telephone': 'ٹیلی فون',
  'For example: 0946-730510. The link that dials it is worked out for you.': 'مثال: 0946-730510۔ نمبر ملانے والا لنک خود بخود بن جاتا ہے۔',
  'Whose telephone it is': 'یہ ٹیلی فون کس کا ہے',
  'Shown in brackets after the number. For example: Office of the Vice Chancellor.': 'نمبر کے بعد قوسین میں دکھایا جاتا ہے۔ مثال: دفتر وائس چانسلر۔',
  'Facebook link': 'فیس بک کا لنک',
  'The Facebook icon.': 'فیس بک کا نشان۔',
  'YouTube link': 'یوٹیوب کا لنک',
  'The YouTube icon.': 'یوٹیوب کا نشان۔',
  'LinkedIn link': 'لنکڈ اِن کا لنک',
  'The LinkedIn icon.': 'لنکڈ اِن کا نشان۔',
  'TikTok link': 'ٹک ٹاک کا لنک',
  'The TikTok icon.': 'ٹک ٹاک کا نشان۔',
  'Map link': 'نقشے کا لنک',
  'Where "Find Us on Map" goes.': '"نقشے پر ہمیں تلاش کریں" کہاں جاتا ہے۔',
  'Quick Links': 'فوری لنکس',
  'The list under "Quick Links", in this order. Up to 8, or none to keep the standard links.': '"فوری لنکس" کے نیچے فہرست، اسی ترتیب سے۔ زیادہ سے زیادہ 8، یا معیاری لنکس رکھنے کے لیے کوئی نہیں۔',
  'Useful Links': 'مفید لنکس',
  'The list under "Useful Links", in this order. Up to 8, or none to keep the standard links.': '"مفید لنکس" کے نیچے فہرست، اسی ترتیب سے۔ زیادہ سے زیادہ 8، یا معیاری لنکس رکھنے کے لیے کوئی نہیں۔',
  'Navigation menu': 'نیویگیشن مینو',
  'The menu in the white bar at the top of every page (and in the phone menu). Add, remove and reorder items and their sub-links, and change the colours. Leave the list empty to keep the standard menu; once you add items, this list is the whole menu.': 'ہر صفحے کے اوپر سفید پٹی (اور فون کے مینو) میں مینو۔ آئٹمز اور ان کے ذیلی لنکس شامل کریں، ہٹائیں، ترتیب بدلیں اور رنگ تبدیل کریں۔ معیاری مینو رکھنے کے لیے فہرست خالی چھوڑ دیں؛ آئٹمز شامل کرنے کے بعد یہی فہرست پورا مینو ہوتی ہے۔',
  'Bar colour': 'پٹی کا رنگ',
  'The background of the menu bar. Standard: white.': 'مینو پٹی کا پس منظر۔ معیاری: سفید۔',
  'Menu text colour': 'مینو کے متن کا رنگ',
  'The menu words, their icons and the lines between. Standard: the deep green.': 'مینو کے الفاظ، ان کے نشان اور درمیان کی لکیریں۔ معیاری: گہرا سبز۔',
  'Highlight colour': 'نمایاں رنگ',
  'The line under the page you are on. Standard: maroon.': 'موجودہ صفحے کے نیچے لکیر۔ معیاری: مرون۔',
  'Apply button text': 'درخواست کے بٹن کا متن',
  'The gold button at the right of the bar. Standard: Apply Here.': 'پٹی کے دائیں طرف سنہری بٹن۔ معیاری: Apply Here۔',
  'Apply button goes to': 'درخواست کا بٹن کہاں جاتا ہے',
  'A page on this site starting with /, or a full address starting with https://': 'اس سائٹ کا صفحہ جو / سے شروع ہو، یا مکمل پتہ جو https:// سے شروع ہو',
  'Menu items': 'مینو آئٹمز',
  'Drag the rows to reorder the menu. 3 to 12 items, or none to keep the standard menu.': 'مینو کی ترتیب بدلنے کے لیے قطاروں کو گھسیٹیں۔ 3 سے 12 آئٹمز، یا معیاری مینو رکھنے کے لیے کوئی نہیں۔',
  'Menu item': 'مینو آئٹم',
  'Hide the "Explore All" row': '"Explore All" کی قطار چھپائیں',
  'Tick this when the item has no page of its own to open.': 'جب آئٹم کا اپنا کوئی صفحہ نہ ہو تو اسے نشان زد کریں۔',
  'Sub-links': 'ذیلی لنکس',
  'The links in the dropdown. With none, the item is a plain link.': 'ڈراپ ڈاؤن میں لنکس۔ اگر کوئی نہ ہو تو آئٹم سادہ لنک ہوتا ہے۔',
  'Sub-link': 'ذیلی لنک',
  'Building': 'عمارت',
  'Clipboard': 'کلپ بورڈ',
  'Download': 'ڈاؤن لوڈ',
  'Gavel': 'ہتھوڑی',
  'Heart': 'دل',
  'Laptop': 'لیپ ٹاپ',
  'Megaphone': 'میگا فون',
  'Newspaper': 'اخبار',
  'Palette': 'رنگوں کی تختی',
  'Rising chart': 'بڑھتا ہوا چارٹ',
  'Video': 'ویڈیو',
  'Wallet': 'بٹوہ',
  'This is a sample figure': 'یہ ایک نمونہ عدد ہے',
  Trophy: 'ٹرافی',
  'Where the figure comes from': 'عدد کہاں سے لیا گیا',
  'Head of department': 'شعبے کا سربراہ',
  'Set this when the news belongs to one department, so it shows on that department’s page. Filled in for you when you are a head of department or a programme coordinator. Leave empty for university-wide news.':
    'جب خبر کسی ایک شعبے سے متعلق ہو تو یہ منتخب کریں، تاکہ وہ اس شعبے کے صفحے پر نظر آئے۔ اگر آپ شعبے کے سربراہ یا پروگرام کوآرڈینیٹر ہیں تو یہ خود بخود بھر جاتا ہے۔ پوری جامعہ کی خبروں کے لیے خالی چھوڑ دیں۔',
  'Set this when the item belongs to one department, so it shows on that department’s page. Filled in for you when you are a head of department or a programme coordinator. Leave empty for university-wide items.':
    'جب یہ اندراج کسی ایک شعبے سے متعلق ہو تو یہ منتخب کریں، تاکہ وہ اس شعبے کے صفحے پر نظر آئے۔ اگر آپ شعبے کے سربراہ یا پروگرام کوآرڈینیٹر ہیں تو یہ خود بخود بھر جاتا ہے۔ پوری جامعہ کے اندراجات کے لیے خالی چھوڑ دیں۔',
  'Set this when the item is about one programme, so it shows on that programme’s page. Filled in for you when you coordinate one programme.':
    'جب یہ اندراج کسی ایک پروگرام کے بارے میں ہو تو یہ منتخب کریں، تاکہ وہ اس پروگرام کے صفحے پر نظر آئے۔ اگر آپ ایک پروگرام کے کوآرڈینیٹر ہیں تو یہ خود بخود بھر جاتا ہے۔',
  'Head of office': 'دفتر کا سربراہ',
  Vision: 'وژن',
  Mission: 'مشن',
  Programmes: 'پروگرامز',
  Programme: 'پروگرام',
  'Programme names as the college offers them.': 'کالج جس نام سے پروگرام پیش کرتا ہے۔',
  Eligibility: 'اہلیت',
  'Curriculum PDF': 'نصاب کی PDF',
  'Fee information link': 'فیس کی معلومات کا لنک',
  'Apply link': 'درخواست دینے کا لنک',
  'Where applicants start their application (the admissions portal page for this programme). Leave empty to hide the Apply button.':
    'جہاں امیدوار اس پروگرام کے لیے درخواست شروع کرتے ہیں (داخلہ پورٹل کا صفحہ)۔ "درخواست دیں" کا بٹن چھپانے کے لیے خالی چھوڑ دیں۔',
  Sector: 'سیکٹر',
  'Affiliation year': 'الحاق کا سال',
  'As the university lists it. Together with the number, this identifies the college.':
    'جیسا جامعہ فہرست میں دیتی ہے۔ نمبر کے ساتھ مل کر یہ کالج کی شناخت بنتا ہے۔',
  'The college website (full URL).': 'کالج کی ویب سائٹ (مکمل URL)۔',
  'Published office or department addresses.': 'دفتر یا شعبے کے شائع شدہ ایڈریس۔',
  'A web page or map link.': 'ویب صفحے یا نقشے کا لنک۔',
  'For example "Directorates".': 'مثلاً "Directorates"۔',
  Aliases: 'متبادل نام',
  Alias: 'متبادل نام',
  'Other words people search for (for example "CS" for Computer Science).':
    'دوسرے الفاظ جن سے لوگ تلاش کرتے ہیں (مثلاً Computer Science کے لیے "CS")۔',
  'The heading this entry is listed under. Together with the name, this identifies the entry.':
    'وہ عنوان جس کے تحت یہ اندراج درج ہے۔ نام کے ساتھ مل کر یہ اندراج کی شناخت بنتا ہے۔',
  Designation: 'عہدہ',
  'Shown publicly only when its visibility is Public.':
    'صرف اس وقت عوام کو دکھایا جاتا ہے جب اس کی نمائش "عوامی" ہو۔',
  'CV link': 'سی وی کا لنک',
  Publications: 'اشاعتیں',
  Publication: 'اشاعت',
  'Title of the publication': 'اشاعت کا عنوان',
  Current: 'موجودہ',
  Former: 'سابق',
  Emeritus: 'ایمریٹس',
  Visibility: 'نمائش',
  'Who may see each personal detail. Hidden unless set otherwise.':
    'ہر ذاتی تفصیل کون دیکھ سکتا ہے۔ جب تک مختلف طے نہ کیا جائے، پوشیدہ رہتی ہے۔',
  Hidden: 'پوشیدہ',
  'Staff only': 'صرف عملہ',
  Public: 'عوامی',

  // --- Audit log
  'What happened': 'کیا ہوا',
  Created: 'بنایا گیا',
  Changed: 'تبدیل کیا گیا',
  Deleted: 'حذف کیا گیا',
  'Signed in': 'لاگ اِن کیا',
  'Kind of record': 'ریکارڈ کی قسم',
  'Record number': 'ریکارڈ نمبر',
  'Done by': 'کس نے کیا',
  'A signed-in person': 'لاگ اِن شخص',
  'The system (scheduled job)': 'نظام (طے شدہ کام)',
  'A visitor who was not signed in': 'ایک زائر جو لاگ اِن نہیں تھا',
  'Person number': 'شخص کا نمبر',
  'Their role': 'ان کا کردار',
  'Their email': 'ان کی ای میل',
  'Moved from stage': 'جس مرحلے سے منتقل ہوا',
  'Moved to stage': 'جس مرحلے میں منتقل ہوا',
  'What changed': 'کیا تبدیل ہوا',

  // --- Search plugin
  'This is a collection of automatically created search results. These results are used by the global site search and will be updated automatically as documents in the CMS are created or updated.':
    'یہ خود کار طریقے سے بنائے گئے تلاش کے نتائج کا مجموعہ ہے۔ یہ نتائج سائٹ کی عمومی تلاش میں استعمال ہوتے ہیں اور CMS میں دستاویزات بنانے یا بدلنے پر خود بخود اپ ڈیٹ ہو جاتے ہیں۔',
  'Submission Data': 'جمع کرائی گئی معلومات',
  'Submission Datum': 'جمع کرائی گئی معلومات کا اندراج',
  // --- Department page content (slice 3ad)
  'A photograph of the department building. It needs alt text.':
    'شعبے کی عمارت کی تصویر۔ اس کا متبادل متن ضروری ہے۔',
  'About the department': 'شعبے کے بارے میں',
  Answer: 'جواب',
  Brain: 'دماغ',
  Briefcase: 'بریف کیس',
  'Campus photo': 'کیمپس کی تصویر',
  Cap: 'ٹوپی (ڈگری)',
  Career: 'کیریئر',
  Careers: 'کیریئر',
  Chart: 'چارٹ',
  Cloud: 'بادل',
  Code: 'کوڈ',
  'Common questions, up to 12.': 'عام سوالات، زیادہ سے زیادہ 12۔',
  Database: 'ڈیٹا بیس',
  'Departments are listed from the lowest number up. Leave empty to list it last.':
    'شعبے سب سے چھوٹے نمبر سے شروع ہو کر دکھائے جاتے ہیں۔ آخر میں دکھانے کے لیے خالی چھوڑیں۔',
  'Equipment or software, up to 6.': 'آلات یا سافٹ ویئر، زیادہ سے زیادہ 6۔',
  Flask: 'فلاسک',
  'For example "DCST".': 'مثلاً "DCST"۔',
  Gear: 'گیئر',
  Globe: 'گلوب',
  Highlight: 'نمایاں نکتہ',
  Highlights: 'نمایاں نکات',
  'It needs alt text in the media library.': 'میڈیا لائبریری میں اس کا متبادل متن ضروری ہے۔',
  Item: 'اندراج',
  'Keywords, up to 6.': 'کلیدی الفاظ، زیادہ سے زیادہ 6۔',
  Lab: 'لیب',
  'Laboratories and facilities, up to 6.': 'تجربہ گاہیں اور سہولیات، زیادہ سے زیادہ 6۔',
  Labs: 'لیبز',
  Layers: 'تہیں',
  Location: 'مقام',
  'Main picture': 'مرکزی تصویر',
  Network: 'نیٹ ورک',
  'Office hours': 'دفتری اوقات',
  'One or two sentences at the top. Keep it different from About.':
    'اوپر ایک یا دو جملے۔ اسے "بارے میں" سے مختلف رکھیں۔',
  'One short line under the name. Not shown on the public page yet.':
    'نام کے نیچے ایک مختصر سطر۔ ابھی عوامی صفحے پر نہیں دکھائی جاتی۔',
  'Page content': 'صفحے کا مواد',
  Paragraph: 'پیراگراف',
  Paragraphs: 'پیراگراف',
  Picture: 'تصویر',
  'Plain paragraphs, up to 4.': 'سادہ پیراگراف، زیادہ سے زیادہ 4۔',
  Question: 'سوال',
  Questions: 'سوالات',
  'Questions and answers': 'سوالات اور جوابات',
  // --- Statistics bar and head-of-department card (slice 3br). Draft, like every line in this file.
  'Statistics bar': 'اعداد و شمار کی پٹی',
  'The figures in the bar under the top picture, up to 5. Each has an icon, a figure and a label, for example "5" and "degree programmes". Leave empty to show the automatic figures.':
    'اوپر کی تصویر کے نیچے پٹی میں اعداد، زیادہ سے زیادہ 5۔ ہر ایک میں آئیکن، عدد اور لیبل ہے، مثلاً "5" اور "ڈگری پروگرام"۔ خالی چھوڑیں تو خودکار اعداد دکھائے جائیں گے۔',
  'The big text, for example 5, 4 years or 80+.': 'بڑا متن، مثلاً 5، 4 سال یا 80+۔',
  'The words under the figure, for example "degree programmes".':
    'عدد کے نیچے الفاظ، مثلاً "ڈگری پروگرام"۔',
  'Head of department card': 'شعبے کے سربراہ کا کارڈ',
  'The head’s portrait and details, shown in the card beside About and in the Faculty section. Leave a part empty to keep the standard one.':
    'سربراہ کی تصویر اور تفصیل، جو "تعارف" کے ساتھ والے کارڈ اور اساتذہ کے حصے میں دکھائی جاتی ہے۔ کسی حصے کو خالی چھوڑیں تو معیاری حصہ برقرار رہے گا۔',
  'Role tag': 'عہدے کا ٹیگ',
  'The small tag over the name. Standard: "Head of Department (HoD)".':
    'نام کے اوپر چھوٹا ٹیگ۔ معیاری: "Head of Department (HoD)"۔',
  'For example "Professor and Chairman".': 'مثلاً "پروفیسر اور چیئرمین"۔',
  Portrait: 'تصویر',
  'A portrait, about 4:5. Use the head’s own photograph, with their consent. It needs alt text in the media library.':
    'تقریباً 4:5 کی تصویر۔ سربراہ کی اپنی تصویر ان کی رضامندی سے استعمال کریں۔ میڈیا لائبریری میں اس کا متبادل متن ضروری ہے۔',
  'Qualifications and experience': 'تعلیمی قابلیت اور تجربہ',
  'One line each, shown as bullets, for example a degree and where it was earned. Up to 8.':
    'ہر ایک ایک سطر میں، نکات کی صورت میں، مثلاً ڈگری اور اس کا ادارہ۔ زیادہ سے زیادہ 8۔',
  Line: 'سطر',
  Lines: 'سطریں',
  // --- Coordinators and faculty cards (slice 3bs). Draft, like every line in this file.
  'Coordinators and faculty': 'کوآرڈینیٹرز اور اساتذہ',
  'The programme coordinators and faculty members shown under Faculty, up to 24. The head of department is edited in the Head of department card. Leave empty to keep the standard list.':
    'اساتذہ کے حصے میں دکھائے جانے والے پروگرام کوآرڈینیٹرز اور اساتذہ، زیادہ سے زیادہ 24۔ شعبے کے سربراہ کو "شعبے کے سربراہ کا کارڈ" میں ایڈٹ کریں۔ خالی چھوڑیں تو معیاری فہرست برقرار رہے گی۔',
  'Coordinators are shown first, with the programmes they coordinate.':
    'کوآرڈینیٹرز پہلے دکھائے جاتے ہیں، ان پروگراموں کے ساتھ جن کے وہ کوآرڈینیٹر ہیں۔',
  'Faculty member': 'استاد',
  'The small tag over the name. Standard: "Coordinator" or "Faculty".':
    'نام کے اوپر چھوٹا ٹیگ۔ معیاری: "Coordinator" یا "Faculty"۔',
  'For example "Assistant Professor".': 'مثلاً "اسسٹنٹ پروفیسر"۔',
  'A portrait, about 4:5, with the person’s consent. It needs alt text in the media library.':
    'تقریباً 4:5 کی تصویر، اس شخص کی رضامندی سے۔ میڈیا لائبریری میں اس کا متبادل متن ضروری ہے۔',
  Qualifications: 'تعلیمی قابلیت',
  'One line each, up to 6.': 'ہر ایک ایک سطر میں، زیادہ سے زیادہ 6۔',
  'Programmes coordinated': 'زیرِ نگرانی پروگرام',
  'For a coordinator: the programmes of this department they coordinate.':
    'کوآرڈینیٹر کے لیے: اس شعبے کے وہ پروگرام جن کے وہ کوآرڈینیٹر ہیں۔',
  // --- Alumni on department and programme pages (slice 3at). Draft, like every line in this file.
  Alumni: 'سابق طلبہ',
  Alumnus: 'سابق طالب علم',
  'Year of graduation': 'سالِ فراغت',
  Thesis: 'مقالہ',
  'Final-year project': 'آخری سال کا منصوبہ',
  'Research paper': 'تحقیقی مقالہ',
  Headline: 'سرخی',
  'Link to the work': 'کام کا لنک',
  'What the work is, in one line.': 'کام کیا ہے، ایک سطر میں۔',
  'Two or three sentences about the work.': 'کام کے بارے میں دو یا تین جملے۔',
  'A portrait, about 4:5. Only with the person’s consent. It needs alt text in the media library.':
    'تقریباً 4:5 کا پورٹریٹ۔ صرف اس شخص کی رضامندی سے۔ میڈیا لائبریری میں اس کا متبادل متن ضروری ہے۔',
  'The public address of the thesis, project or paper (https://...). Leave empty if there is none.':
    'مقالے، منصوبے یا تحقیقی مقالے کا عوامی پتہ (https://...)۔ نہ ہو تو خالی چھوڑ دیں۔',
  'Graduates whose work you want to show, up to 6. Add a photograph only with the person’s consent. Leave empty to show the example entries.':
    'وہ فارغ التحصیل افراد جن کا کام آپ دکھانا چاہتے ہیں، زیادہ سے زیادہ 6۔ تصویر صرف اس شخص کی رضامندی سے شامل کریں۔ مثالی اندراجات دکھانے کے لیے خالی چھوڑ دیں۔',
  'Research area': 'تحقیقی شعبہ',
  'Research areas': 'تحقیقی شعبے',
  Rocket: 'راکٹ',
  Search: 'تلاش',
  Shield: 'ڈھال',
  'Short name': 'مختصر نام',
  'Short reasons to choose the department. Up to 6.':
    'اس شعبے کو چننے کی مختصر وجوہات، زیادہ سے زیادہ 6۔',
  'Show order': 'ترتیب',
  'Societies, events and support for students. Up to 6.':
    'طلبہ کی انجمنیں، تقریبات اور معاونت، زیادہ سے زیادہ 6۔',
  Spark: 'چنگاری',
  'Student life': 'طلبہ کی زندگی',
  Tagline: 'ٹیگ لائن',
  'The small picture drawn beside the title.': 'عنوان کے ساتھ دکھائی جانے والی چھوٹی تصویر۔',
  'The words and pictures of the department page. Plain text only: no links, no formatting. Leave a part empty to leave that section out of the page.':
    'شعبے کے صفحے کے الفاظ اور تصاویر۔ صرف سادہ متن: کوئی لنک نہیں، کوئی فارمیٹنگ نہیں۔ کسی حصے کو صفحے سے نکالنے کے لیے اسے خالی چھوڑیں۔',
  Tools: 'ٹولز',
  'Topics the department works on. Up to 6.': 'جن موضوعات پر شعبہ کام کرتا ہے، زیادہ سے زیادہ 6۔',
  'Where graduates work. Up to 8.': 'فارغ التحصیل افراد کہاں کام کرتے ہیں، زیادہ سے زیادہ 8۔',
  'Where the department is on campus. Not shown on the public page yet.':
    'کیمپس میں شعبہ کہاں ہے۔ ابھی عوامی صفحے پر نہیں دکھایا جاتا۔',
  'When the office is open. Not shown on the public page yet.':
    'دفتر کب کھلا ہوتا ہے۔ ابھی عوامی صفحے پر نہیں دکھایا جاتا۔',
  // --- Programme page content (slice 3ae)
  'Programmes are listed on the department page from the lowest number up. Leave empty to list it last.':
    'پروگرام شعبے کے صفحے پر کم سے کم نمبر سے شروع ہو کر دکھائے جاتے ہیں۔ آخر میں دکھانے کے لیے خالی چھوڑ دیں۔',
  'The words and pictures of the programme page. Plain text only: no links, no formatting. Leave a part empty to leave that section out of the page.':
    'پروگرام کے صفحے کے الفاظ اور تصاویر۔ صرف سادہ متن: نہ روابط، نہ فارمیٹنگ۔ کسی حصے کو صفحے سے نکالنے کے لیے اسے خالی چھوڑ دیں۔',
  'For example "BS CS".': 'مثال کے طور پر "BS CS"۔',
  'One or two sentences for the card on the department page.':
    'شعبے کے صفحے پر کارڈ کے لیے ایک یا دو جملے۔',
  'Card picture': 'کارڈ کی تصویر',
  'The small picture on the department page card. It needs alt text.':
    'شعبے کے صفحے کے کارڈ پر چھوٹی تصویر۔ اس کا متبادل متن ضروری ہے۔',
  'Overview picture': 'جائزے کی تصویر',
  'The light picture beside the overview. It needs alt text.':
    'جائزے کے ساتھ ہلکی تصویر۔ اس کا متبادل متن ضروری ہے۔',
  'About the programme': 'پروگرام کے بارے میں',
  'Learning outcomes': 'سیکھنے کے نتائج',
  'What a graduate can do, one line each, up to 8.':
    'فارغ التحصیل کیا کر سکتا ہے، ہر ایک ایک سطر میں، زیادہ سے زیادہ 8۔',
  Outcome: 'نتیجہ',
  Outcomes: 'نتائج',
  'Why study this': 'یہ کیوں پڑھیں',
  'Short reasons to choose the programme. Up to 6.':
    'پروگرام چننے کی مختصر وجوہات۔ زیادہ سے زیادہ 6۔',
  Reason: 'وجہ',
  Tracks: 'ٹریکس',
  'Areas a student can specialise in. Up to 6.':
    'وہ شعبے جن میں طالب علم مہارت حاصل کر سکتا ہے۔ زیادہ سے زیادہ 6۔',
  Track: 'ٹریک',
  Skills: 'مہارتیں',
  'Groups of skills students gain, up to 6.':
    'طلبہ کو حاصل ہونے والی مہارتوں کے گروہ، زیادہ سے زیادہ 6۔',
  'Skill group': 'مہارتوں کا گروہ',
  'Skill groups': 'مہارتوں کے گروہ',
  'Group name': 'گروہ کا نام',
  'Up to 8.': 'زیادہ سے زیادہ 8۔',
  'Curriculum by semester': 'سمسٹر وار نصاب',
  'One row for each semester: its year (1 to 6) and term (1 or 2), then the course names. Up to 12 rows.':
    'ہر سمسٹر کے لیے ایک قطار: اس کا سال (1 سے 6) اور ٹرم (1 یا 2)، پھر کورسز کے نام۔ زیادہ سے زیادہ 12 قطاریں۔',
  Semester: 'سمسٹر',
  Semesters: 'سمسٹرز',
  Year: 'سال',
  'Year of study, 1 to 6.': 'تعلیمی سال، 1 سے 6۔',
  Term: 'ٹرم',
  'First semester': 'پہلا سمسٹر',
  'Second semester': 'دوسرا سمسٹر',
  Courses: 'کورسز',
  'Course names, up to 8.': 'کورسز کے نام، زیادہ سے زیادہ 8۔',
  // --- Programme coordinators (slice 3ah)
  'Programmes they coordinate': 'وہ پروگرام جن کے وہ کوآرڈینیٹر ہیں',
  'For a programme coordinator: the programmes this person writes drafts for. They can edit only these programmes (not the department page, not other programmes) and send them to the head of the department. A head of department can pick only programmes of their own department. Leave empty for an Editor of a whole office.':
    'پروگرام کوآرڈینیٹر کے لیے: وہ پروگرام جن کے مسودے یہ شخص لکھتا ہے۔ وہ صرف انہی پروگراموں میں تبدیلی کر سکتے ہیں (شعبے کا صفحہ نہیں، دوسرے پروگرام نہیں) اور انہیں شعبے کے سربراہ کو بھیجتے ہیں۔ شعبے کا سربراہ صرف اپنے شعبے کے پروگرام چن سکتا ہے۔ پورے دفتر کے ایڈیٹر کے لیے خالی چھوڑ دیں۔',
  // Home page content: Our Alumni
  'Our Alumni': 'ہمارے سابق طلبہ',
  Heading: 'عنوان',
  'Leave empty to keep "Our Alumni".': 'خالی چھوڑیں تو "ہمارے سابق طلبہ" برقرار رہے گا۔',
  'Sentence under the heading': 'عنوان کے نیچے جملہ',
  'Leave empty to keep the standard sentence.': 'خالی چھوڑیں تو معیاری جملہ برقرار رہے گا۔',
  'The "Our Alumni" cards on the home page and the page each card opens. Works you add here replace the sample works (and the Sample tag); with none, the samples stay. Enter only graduates who have agreed in writing to be shown, with their thesis or research confirmed by the department.':
    'ہوم پیج پر "ہمارے سابق طلبہ" کے کارڈ اور ہر کارڈ سے کھلنے والا صفحہ۔ یہاں شامل کردہ کام نمونے کے کاموں (اور نمونہ ٹیگ) کی جگہ لے لیتے ہیں؛ کوئی کام نہ ہو تو نمونے رہتے ہیں۔ صرف وہ فارغ التحصیل افراد شامل کریں جنہوں نے تحریری رضامندی دی ہو اور جن کا مقالہ یا تحقیق شعبے نے تصدیق کر دی ہو۔',
  'Up to 30 works, in this order; drag to reorder. The first 6 are the cards on the home page. Every work has its own page (abstract, keywords, full text) and all of them are listed on the Alumni research page.':
    'زیادہ سے زیادہ 30 کام، اسی ترتیب میں؛ ترتیب بدلنے کے لیے گھسیٹیں۔ پہلے 6 ہوم پیج کے کارڈ ہیں۔ ہر کام کا اپنا صفحہ ہے (خلاصہ، کلیدی الفاظ، مکمل متن) اور سب "سابق طلبہ کی تحقیق" کے صفحے پر درج ہیں۔',
  'Link to the full text': 'مکمل متن کا لنک',
  'Where the full work lives: a repository, journal or PDF (https://…) or a page on this site (/…). It becomes the "Read the full work" button on the work’s own page. Leave empty if there is none.':
    'مکمل کام جہاں موجود ہے: ریپازیٹری، جریدہ یا پی ڈی ایف (https://…) یا اس سائٹ کا کوئی صفحہ (/…)۔ یہ کام کے اپنے صفحے پر "مکمل کام پڑھیں" کا بٹن بنتا ہے۔ نہ ہو تو خالی چھوڑیں۔',
  Abstract: 'خلاصہ',
  'The abstract on the work’s own page, one paragraph per row, in order.': 'کام کے اپنے صفحے پر خلاصہ، ہر قطار میں ایک پیراگراف، ترتیب سے۔',
  Keywords: 'کلیدی الفاظ',
  'Short keywords shown under the abstract.': 'خلاصے کے نیچے دکھائے جانے والے مختصر کلیدی الفاظ۔',
  'Page address': 'صفحے کا پتہ',
  'The last part of the work’s page address, /alumni/research/… Leave empty and it is made from the title when you save. Changing it changes the address.':
    'کام کے صفحے کے پتے کا آخری حصہ، /alumni/research/… خالی چھوڑیں تو محفوظ کرتے وقت عنوان سے بن جاتا ہے۔ اسے بدلنے سے پتہ بدل جاتا ہے۔',
  'Alumni cards': 'سابق طلبہ کے کارڈ',
  'Alumni card': 'سابق طالب علم کا کارڈ',
  'A portrait or landscape photograph. It needs alt text and a recorded rights status in the Media library before you can publish.':
    'پورٹریٹ یا لینڈ سکیپ تصویر۔ شائع کرنے سے پہلے میڈیا لائبریری میں اس کا متبادل متن اور حقوق کی حیثیت درج ہونا ضروری ہے۔',
  'For example: Department of Geology.': 'مثال کے طور پر: شعبۂ ارضیات۔',
  'The year of graduation or of the thesis.': 'فراغت یا مقالے کا سال۔',
  'Thesis or research title': 'مقالے یا تحقیق کا عنوان',
  'The headline of the card.': 'کارڈ کی سرخی۔',
  'One-sentence summary': 'ایک جملے کا خلاصہ',
  // Special days
  'Special day': 'خصوصی دن',
  'Special days': 'خصوصی دن',
  'Greetings for national and religious days, and calm notes for solemn ones. They show on the site only between their dates and then go away by themselves.': 'قومی اور مذہبی دنوں کے لیے مبارک باد، اور سوگ کے دنوں کے لیے پُرسکون پیغام۔ یہ صرف اپنی تاریخوں کے درمیان سائٹ پر نظر آتے ہیں اور پھر خود ہی ختم ہو جاتے ہیں۔',
  'Name of the day': 'دن کا نام',
  'For staff only, to find it in the list. For example: Independence Day.': 'صرف عملے کے لیے، فہرست میں تلاش کرنے کو۔ مثال: یومِ آزادی۔',
  'Major: greeting slide first, a ribbon, an optional full-screen greeting and a footer line. Standard: one greeting slide. Quiet: a calm message and a muted look with nothing festive; it wins if it overlaps another day.': 'بڑا: پہلے مبارک باد کی سلائیڈ، ایک پٹی، اختیاری پوری اسکرین مبارک باد اور فٹر کی ایک سطر۔ معیاری: مبارک باد کی ایک سلائیڈ۔ خاموش: پُرسکون پیغام اور مدھم انداز، کوئی جشن کی چیز نہیں؛ کسی اور دن سے ٹکرائے تو یہی غالب رہتا ہے۔',
  'Major (greeting slide, ribbon, optional full-screen greeting, footer line)': 'بڑا (مبارک باد کی سلائیڈ، پٹی، اختیاری پوری اسکرین مبارک باد، فٹر کی سطر)',
  'Standard (one greeting slide, optional ribbon)': 'معیاری (مبارک باد کی ایک سلائیڈ، اختیاری پٹی)',
  'Quiet or solemn (calm message, muted look)': 'خاموش یا سوگ (پُرسکون پیغام، مدھم انداز)',
  'Repeats every year on this date': 'ہر سال اسی تاریخ کو دہرایا جائے',
  'Switch on for a fixed date such as 14 August. Leave off for a day that moves, such as Eid: enter its own start and end instead.': 'مقررہ تاریخ جیسے 14 اگست کے لیے آن کریں۔ جو دن بدلتا رہتا ہے جیسے عید، اس کے لیے بند رکھیں اور اس کا اپنا آغاز اور اختتام لکھیں۔',
  'Month (1 to 12)': 'مہینہ (1 سے 12)',
  'Day of the month': 'مہینے کا دن',
  'Number of days': 'دنوں کی تعداد',
  'How many days it runs, starting on that date.': 'اس تاریخ سے شروع ہو کر کتنے دن چلے گا۔',
  'Pakistan time.': 'پاکستانی وقت۔',
  'Ends': 'اختتام',
  'The day goes back to normal by itself after this time.': 'اس وقت کے بعد دن خود ہی معمول پر آ جاتا ہے۔',
  'Tentative (waiting for the moon sighting or an official announcement)': 'عارضی (چاند نظر آنے یا سرکاری اعلان کا انتظار)',
  'Tick it while the date is not confirmed, and untick it when it is. Staff see this in the list; visitors are not told.': 'تاریخ طے نہ ہو تو نشان لگائیں اور طے ہونے پر ہٹا دیں۔ عملہ اسے فہرست میں دیکھتا ہے؛ زائرین کو نہیں بتایا جاتا۔',
  'Greeting headline': 'مبارک باد کی سرخی',
  'Required to publish. For example: Happy Independence Day.': 'شائع کرنے کے لیے ضروری۔ مثال: یومِ آزادی مبارک۔',
  'Greeting message': 'مبارک باد کا پیغام',
  'Required to publish. One or two sentences, shown on the greeting slide.': 'شائع کرنے کے لیے ضروری۔ ایک یا دو جملے، مبارک باد کی سلائیڈ پر دکھائے جاتے ہیں۔',
  'Greeting picture': 'مبارک باد کی تصویر',
  'Optional. Without one the slide is plain navy with the greeting. Quiet days ignore festive pictures: choose a calm one.': 'اختیاری۔ تصویر کے بغیر سلائیڈ سادہ نیلی ہوتی ہے جس پر پیغام ہوتا ہے۔ خاموش دنوں میں جشن کی تصویر نہ لگائیں: پُرسکون تصویر چنیں۔',
  'Ribbon text': 'پٹی کی عبارت',
  'The thin line under the top bar. Required for Major and Quiet days; for a Standard day, leave empty to show no ribbon.': 'اوپر کی پٹی کے نیچے پتلی سطر۔ بڑے اور خاموش دنوں کے لیے ضروری؛ معیاری دن میں خالی چھوڑیں تو پٹی نہیں دکھے گی۔',
  'Optional. For example: Read the message.': 'اختیاری۔ مثال: پیغام پڑھیں۔',
  'Related news post': 'متعلقہ خبر',
  'Optional. When there is no button link, the slide links to this news post.': 'اختیاری۔ بٹن کا لنک نہ ہو تو سلائیڈ اسی خبر سے جڑے گی۔',
  'Full-screen greeting when the site opens (Major days only)': 'سائٹ کھلتے ہی پوری اسکرین پر مبارک باد (صرف بڑے دن)',
  'Full-screen title (and the picture\'s description for screen readers)': 'پوری اسکرین کا عنوان (اور اسکرین ریڈر کے لیے تصویر کی تفصیل)',
  'Full-screen message (used when there is no picture)': 'پوری اسکرین کا پیغام (جب تصویر نہ ہو تب استعمال ہوتا ہے)',
  'Footer line (Major days only)': 'فٹر کی سطر (صرف بڑے دن)',
  'One short line at the bottom of every page during the day.': 'دن کے دوران ہر صفحے کے نیچے ایک مختصر سطر۔',
  'Festive look': 'تہواری انداز',
  'Optional decoration on the greeting slide and the ribbon: lanterns, bunting, sparkles and so on. Quiet days ignore it and stay plain.': 'مبارک باد کی سلائیڈ اور پٹی پر اختیاری آرائش: فانوس، جھنڈیاں، چمک وغیرہ۔ خاموش دن اسے نظر انداز کرتے ہیں اور سادہ رہتے ہیں۔',
  'None (plain)': 'کوئی نہیں (سادہ)',
  'Crescent and lanterns (Eid, Rabi ul Awal)': 'ہلال اور فانوس (عید، ربیع الاول)',
  'National (flag bunting, star and crescent)': 'قومی (جھنڈیاں، چاند ستارہ)',
  'Celebration (sparkles)': 'جشن (چمک)',
  'Learning (books and pencils)': 'تعلیم (کتابیں اور پنسلیں)',
  'Nature (mountains and leaves)': 'فطرت (پہاڑ اور پتے)',
  'University crest in the top bar': 'اوپر کی پٹی میں جامعہ کا نشان',
  'The official crest is never edited. A badge sits beside it for the day (a quiet day gets a black mourning ribbon). A special logo picture replaces it for the day only.': 'سرکاری نشان میں کبھی ترمیم نہیں کی جاتی۔ دن بھر اس کے ساتھ ایک چھوٹا بیج لگتا ہے (خاموش دن پر سیاہ سوگ کی پٹی)۔ خصوصی لوگو کی تصویر صرف اسی دن اس کی جگہ لیتی ہے۔',
  'Unchanged crest': 'نشان جوں کا توں',
  'Crest with a small badge and glow (the crest itself is not altered)': 'نشان کے ساتھ چھوٹا بیج اور چمک (نشان میں ترمیم نہیں)',
  'A special logo picture instead of the crest, for the day': 'اس دن کے لیے نشان کی جگہ خصوصی لوگو کی تصویر',
  'Special logo picture': 'خصوصی لوگو کی تصویر',
  'Square or round, on a transparent or plain background. Used instead of the crest while the day lasts.': 'چوکور یا گول، شفاف یا سادہ پس منظر پر۔ دن بھر نشان کی جگہ استعمال ہوتی ہے۔',
  // Pinned notices
  'Show at the top': 'سب سے اوپر دکھائیں',
  'Show at the top of the list': 'فہرست میں سب سے اوپر دکھائیں',
  'Holds this notice at the top of the Notices list and the home page notices box, marked Pinned. Up to three are shown (the newest). This is not the same as "Keep in current lists".':
    'اس نوٹس کو نوٹس کی فہرست اور ہوم پیج کے نوٹس باکس میں سب سے اوپر "نمایاں" کے نشان کے ساتھ رکھتا ہے۔ زیادہ سے زیادہ تین دکھائے جاتے ہیں (سب سے نئے)۔ یہ "موجودہ فہرستوں میں رکھیں" سے مختلف ہے۔',
  'Keep at the top until': 'اوپر رکھیں اس وقت تک',
  'Optional (Pakistan time). After this time the notice goes back to its normal place by itself. Leave empty to keep it at the top until you untick the box.':
    'اختیاری (پاکستانی وقت)۔ اس وقت کے بعد نوٹس خود اپنی عام جگہ پر چلا جاتا ہے۔ خانہ ہٹانے تک اوپر رکھنے کے لیے خالی چھوڑیں۔',
  // Campus status
  'Campus status': 'کیمپس کی صورتِ حال',
  'Open as usual': 'معمول کے مطابق کھلا',
  'Campus closed': 'کیمپس بند ہے',
  'Late start': 'تاخیر سے آغاز',
  'Classes online': 'کلاسیں آن لائن',
  'Exams in progress': 'امتحانات جاری ہیں',
  'Reduced services': 'محدود خدمات',
  'Open as usual shows nothing. Any other choice shows a slim notice on every page once it is published. The status is always written as a word on the notice.':
    '"معمول کے مطابق کھلا" کچھ نہیں دکھاتا۔ کوئی اور انتخاب شائع ہوتے ہی ہر صفحے پر ایک پتلی اطلاع دکھاتا ہے۔ صورتِ حال اطلاع پر ہمیشہ لفظوں میں لکھی ہوتی ہے۔',
  Sentence: 'جملہ',
  'Optional. One short sentence, for example the reason or what students should do. If you leave it empty, a plain sentence for the status is shown.':
    'اختیاری۔ ایک مختصر جملہ، مثلاً وجہ یا طلبہ کیا کریں۔ خالی چھوڑیں تو صورتِ حال کا سادہ جملہ دکھایا جاتا ہے۔',
  From: 'ابتدا',
  'Optional. The notice appears at this time (Pakistan time). Leave empty to show it as soon as it is published.':
    'اختیاری۔ اطلاع اس وقت (پاکستانی وقت) ظاہر ہوتی ہے۔ شائع ہوتے ہی دکھانے کے لیے خالی چھوڑیں۔',
  Until: 'اختتام',
  'Optional. The notice hides itself after this time without anyone publishing again, and says "Until …". Leave empty to keep it until you set the status back to Open as usual.':
    'اختیاری۔ اطلاع اس وقت کے بعد خود ہٹ جاتی ہے، دوبارہ شائع کرنے کی ضرورت نہیں، اور "تک …" لکھتی ہے۔ صورتِ حال "معمول کے مطابق کھلا" پر واپس کرنے تک رکھنے کے لیے خالی چھوڑیں۔',
  'Optional. For example: Read the notice.': 'اختیاری۔ مثلاً: نوٹس پڑھیں۔',
  'Link address': 'لنک کا پتہ',
  'A page on this site (/…) or an address (https://…). Needed if there is link text.':
    'اس سائٹ کا صفحہ (/…) یا ویب پتہ (https://…)۔ لنک کا متن ہو تو ضروری ہے۔',
  'A picture covers the whole screen for a few seconds, then fades away by itself. Shown once to each visitor on their first visit during the day; a Skip button is always there.': 'ایک تصویر چند سیکنڈ کے لیے پوری اسکرین کو ڈھانپ لیتی ہے، پھر خود ہی مدھم ہو جاتی ہے۔ ہر زائر کو دن میں پہلی آمد پر ایک بار دکھائی جاتی ہے؛ چھوڑیں کا بٹن ہمیشہ موجود ہے۔',
  'Full-screen picture': 'پوری اسکرین کی تصویر',
  'Design it with the greeting written on it, wide (16:9, for example 1920 by 1080), keeping the words near the centre. On a phone the picture is shown whole over a soft blurred copy of itself, so nothing is cut off. Leave empty to show the title and message below on a plain, decorated screen.': 'اسے مبارک باد لکھ کر بنائیں، چوڑی شکل میں (16:9، مثلاً 1920×1080)، الفاظ مرکز کے قریب رکھیں۔ فون پر تصویر اپنی دھندلی نقل کے اوپر پوری دکھائی جاتی ہے تاکہ کچھ کٹے نہیں۔ خالی چھوڑیں تو نیچے کا عنوان اور پیغام سادہ سجی ہوئی اسکرین پر دکھایا جائے گا۔',
  'Seconds on screen': 'اسکرین پر سیکنڈ',
  'Between 3 and 10. Five is a good length.': '3 سے 10 کے درمیان۔ پانچ مناسب مدت ہے۔',
  'Hide the normal slider pictures for the day': 'اس دن عام سلائیڈر تصاویر چھپائیں',
  'Switch on to show only the greeting in the hero for the day (the normal slides come back by themselves when the day ends). Leave off to keep the normal slides after the greeting.': 'آن کریں تو اس دن ہیرو میں صرف مبارک باد دکھائی جائے گی (دن ختم ہونے پر عام سلائیڈیں خود لوٹ آتی ہیں)۔ بند رکھیں تو مبارک باد کے بعد عام سلائیڈیں برقرار رہتی ہیں۔',
  // Admissions contact
  'Admissions contact': 'داخلوں سے رابطہ',
  'WhatsApp number': 'واٹس ایپ نمبر',
  'With its country code, for example +92 300 1234567, or a local mobile number, 0300 1234567. Leave empty to show no button. Use a number that people can really reach on WhatsApp.':
    'ملک کے کوڈ کے ساتھ، مثلاً +92 300 1234567، یا مقامی موبائل نمبر، 0300 1234567۔ بٹن نہ دکھانے کے لیے خالی چھوڑیں۔ ایسا نمبر لکھیں جس پر لوگ واقعی واٹس ایپ پر رابطہ کر سکیں۔',
  'First message': 'پہلا پیغام',
  'The message that is ready to send when the visitor opens WhatsApp. They can change it before sending.':
    'وہ پیغام جو واٹس ایپ کھلنے پر بھیجنے کے لیے تیار ہوتا ہے۔ زائر بھیجنے سے پہلے اسے بدل سکتا ہے۔',
  'When you reply': 'جواب کب دیا جاتا ہے',
  "Optional. For example: We reply on working days, 9 am to 4 pm. Shown as the button's hint.":
    'اختیاری۔ مثلاً: ہم کام کے دنوں میں صبح 9 سے شام 4 بجے تک جواب دیتے ہیں۔ بٹن کے نیچے اشارے کے طور پر دکھایا جاتا ہے۔',
  'Where the number was confirmed': 'نمبر کی تصدیق کہاں سے ہوئی',
  'Required to publish a number. For example: Confirmed by the Admissions office, letter of 3 December 2026.':
    'نمبر شائع کرنے کے لیے لازمی۔ مثلاً: داخلہ دفتر نے تصدیق کی، 3 دسمبر 2026 کا خط۔',
  'Confirmed on': 'تصدیق کی تاریخ',
  'Required to publish a number. The day the number was confirmed.': 'نمبر شائع کرنے کے لیے لازمی۔ وہ دن جب نمبر کی تصدیق ہوئی۔',
  // Admission calculators
  'Admission calculators':
    'داخلہ کیلکولیٹرز',
  'Merit formula':
    'میرٹ کا فارمولا',
  'Parts of the merit formula':
    'میرٹ فارمولے کے حصے',
  'Each part is one exam or test, for example Matric, Intermediate, Entry test. The shares of all the parts must add up to 100. Up to 8 parts.':
    'ہر حصہ ایک امتحان یا ٹیسٹ ہے، مثلاً میٹرک، انٹرمیڈیٹ، داخلہ ٹیسٹ۔ تمام حصوں کے تناسب کا مجموعہ 100 ہونا چاہیے۔ زیادہ سے زیادہ 8 حصے۔',
  'Part':
    'حصہ',
  'Parts':
    'حصے',
  'Share (percent)':
    'تناسب (فیصد)',
  'Share of the aggregate, in percent. For example 40 for forty percent.':
    'ایگریگیٹ میں حصہ، فیصد میں۔ مثلاً چالیس فیصد کے لیے 40۔',
  'These are the official merit numbers':
    'یہ میرٹ کے سرکاری اعداد ہیں',
  'Leave off while the numbers are placeholders: the page then shows a Sample label next to every merit result. Switch on only with the source address and date below.':
    'جب تک اعداد عارضی ہیں اسے بند رکھیں: تب صفحہ ہر میرٹ نتیجے کے ساتھ «نمونہ» کا نشان دکھاتا ہے۔ صرف نیچے ماخذ کے پتے اور تاریخ کے ساتھ آن کریں۔',
  'Where the merit formula comes from':
    'میرٹ کا فارمولا کہاں سے لیا گیا',
  'Required when "official" is on: the web address (https://…) of the document that states the formula.':
    'جب «سرکاری» آن ہو تو لازمی: اس دستاویز کا ویب پتہ (https://…) جس میں فارمولا درج ہے۔',
  'Required when "official" is on: the day the formula was confirmed.':
    'جب «سرکاری» آن ہو تو لازمی: وہ دن جب فارمولے کی تصدیق ہوئی۔',
  'Fee schedule':
    'فیس کا شیڈول',
  'Programmes and fees':
    'پروگرام اور فیسیں',
  'One row for each programme or group of programmes with the same fees. Whole rupees. Up to 30 rows.':
    'ہر پروگرام یا یکساں فیس والے پروگراموں کے گروپ کے لیے ایک قطار۔ پورے روپوں میں۔ زیادہ سے زیادہ 30 قطاریں۔',
  'Programme fee':
    'پروگرام کی فیس',
  'Programme fees':
    'پروگراموں کی فیسیں',
  'How many semesters the programme has.':
    'پروگرام میں کتنے سمسٹر ہیں۔',
  'Admission fee (Rs)':
    'داخلہ فیس (روپے)',
  'Charged once, in the first semester.':
    'ایک بار، پہلے سمسٹر میں لی جاتی ہے۔',
  'Tuition fee per semester (Rs)':
    'فی سمسٹر ٹیوشن فیس (روپے)',
  'Charged every semester.':
    'ہر سمسٹر میں لی جاتی ہے۔',
  'Other charges per semester (Rs)':
    'فی سمسٹر دیگر واجبات (روپے)',
  'Charged every semester: library, labs, exams and so on.':
    'ہر سمسٹر میں لیے جاتے ہیں: لائبریری، لیبارٹریاں، امتحانات وغیرہ۔',
  'These are the official fees':
    'یہ فیس کے سرکاری اعداد ہیں',
  'Leave off while the fees are placeholders: the page then shows a Sample label next to every fee result. Switch on only with the source address and date below.':
    'جب تک فیسیں عارضی ہیں اسے بند رکھیں: تب صفحہ ہر فیس نتیجے کے ساتھ «نمونہ» کا نشان دکھاتا ہے۔ صرف نیچے ماخذ کے پتے اور تاریخ کے ساتھ آن کریں۔',
  'Where the fee schedule comes from':
    'فیس کا شیڈول کہاں سے لیا گیا',
  'Required when "official" is on: the web address (https://…) of the document that states the fees.':
    'جب «سرکاری» آن ہو تو لازمی: اس دستاویز کا ویب پتہ (https://…) جس میں فیسیں درج ہیں۔',
  'Required when "official" is on: the day the fee schedule was confirmed.':
    'جب «سرکاری» آن ہو تو لازمی: وہ دن جب فیس کے شیڈول کی تصدیق ہوئی۔',
  // Emergency banner
  'Emergency banner': 'ہنگامی بینر',
  'Show the banner': 'بینر دکھائیں',
  'Off by default. The banner shows on every page once this is on and the change is published.': 'پہلے سے بند ہوتا ہے۔ یہ آن ہو اور تبدیلی شائع ہو جائے تو بینر ہر صفحے پر نظر آتا ہے۔',
  Kind: 'قسم',
  'Notice is green, Warning is gold, Emergency is maroon. The word also appears on the banner. Colours are fixed so that a banner always reads the same way.':
    'نوٹس سبز، انتباہ سنہری اور ہنگامی صورتِ حال عنابی ہے۔ یہی لفظ بینر پر بھی لکھا ہوتا ہے۔ رنگ مقرر ہیں تاکہ بینر ہمیشہ ایک ہی مفہوم دے۔',
  Warning: 'انتباہ',
  Emergency: 'ہنگامی صورتِ حال',
  'Optional, in bold before the message. For example: Campus closed tomorrow.': 'اختیاری، پیغام سے پہلے موٹے حروف میں۔ مثال کے طور پر: کیمپس کل بند رہے گا۔',
  'Required to publish while the banner is on. Keep it to a sentence or two.': 'بینر آن ہو تو شائع کرنے کے لیے ضروری ہے۔ ایک یا دو جملے رکھیں۔',
  'Button link': 'بٹن کا لنک',
  'A page on this site (/…) or an address (https://…). Needed if there is button text.': 'اس سائٹ کا کوئی صفحہ (/…) یا کوئی پتہ (https://…)۔ بٹن کا متن ہو تو ضروری ہے۔',
  'Hide it after': 'اس کے بعد چھپا دیں',
  'Optional. The banner hides itself after this time without anyone publishing again. Leave empty to keep it until you switch it off.':
    'اختیاری۔ اس وقت کے بعد بینر خود چھپ جاتا ہے، دوبارہ شائع کرنے کی ضرورت نہیں۔ خالی چھوڑیں تو آپ کے بند کرنے تک رہے گا۔',
  // --- Faculty articles (ADR-0039). Draft Urdu, same status as the rest of this file; a native reader should check the wording.
  'Faculty article': 'فیکلٹی مضمون',
  'Faculty articles': 'فیکلٹی مضامین',
  'Articles sent from the faculty portal after a reviewer approved them. The text cannot be edited here: the author changes it in the portal and sends it again, and takes one down there with Take down. What the website team can do here is hide an article from the public site (Platform Admin and Site Manager), and show it again. Hiding does not change the portal.':
    'فیکلٹی پورٹل سے بھیجے گئے مضامین، جائزہ لینے والے کی منظوری کے بعد۔ متن یہاں تبدیل نہیں کیا جا سکتا: مصنف پورٹل میں بدل کر دوبارہ بھیجتا ہے اور وہیں "Take down" سے ہٹاتا ہے۔ ویب سائٹ ٹیم یہاں صرف مضمون کو عوامی سائٹ سے چھپا سکتی ہے (پلیٹ فارم ایڈمن اور سائٹ مینیجر) اور دوبارہ دکھا سکتی ہے۔ چھپانے سے پورٹل میں کچھ نہیں بدلتا۔',
  'Hide from the website':
    'ویب سائٹ سے چھپائیں',
  'Tick to take this article off every public page and out of site search, for example while a problem is looked into. The author and the text are not touched. Untick to show it again. The author sees nothing change in the portal.':
    'نشان لگائیں تو یہ مضمون ہر عوامی صفحے اور سائٹ کی تلاش سے ہٹ جاتا ہے، مثلاً جب کسی مسئلے کی جانچ ہو رہی ہو۔ مصنف اور متن کو چھوا نہیں جاتا۔ نشان ہٹائیں تو دوبارہ دکھائی دے گا۔ مصنف کو پورٹل میں کوئی تبدیلی نظر نہیں آتی۔',
  'Why it is hidden (internal note, never shown on the site)':
    'چھپانے کی وجہ (اندرونی نوٹ، سائٹ پر کبھی نہیں دکھایا جاتا)',
  'Faculty articles wording':
    'فیکلٹی مضامین کے الفاظ',
  'The words around faculty articles: the heading of the band on the home page and the heading and sentence at the top of the Articles page. Leave a box empty to keep the standard words. The articles themselves are written and approved in the faculty portal.':
    'فیکلٹی مضامین کے گرد الفاظ: ہوم پیج پر پٹی کا عنوان اور مضامین کے صفحے کے اوپر کا عنوان اور جملہ۔ معیاری الفاظ رکھنے کے لیے خانہ خالی چھوڑیں۔ مضامین خود فیکلٹی پورٹل میں لکھے اور منظور کیے جاتے ہیں۔',
  'Home page band heading':
    'ہوم پیج پٹی کا عنوان',
  'Standard: From our Faculty.':
    'معیاری: From our Faculty۔',
  'Home page band heading (Urdu)':
    'ہوم پیج پٹی کا عنوان (اردو)',
  'Shown when a visitor switches the site to Urdu. Empty: the standard Urdu words.':
    'جب زائر سائٹ کو اردو پر کرے تو دکھایا جاتا ہے۔ خالی ہو تو معیاری اردو الفاظ۔',
  'Articles page heading':
    'مضامین کے صفحے کا عنوان',
  'Standard: Articles.':
    'معیاری: Articles۔',
  'Articles page sentence':
    'مضامین کے صفحے کا جملہ',
  'Standard: Articles by the university\'s faculty, read and approved before they appear here. If you change it, keep it true: articles are approved before they appear.':
    'معیاری: Articles by the university\'s faculty, read and approved before they appear here۔ بدلیں تو اسے درست رکھیں: مضامین ظاہر ہونے سے پہلے منظور ہوتے ہیں۔',
  'Pin to the home page':
    'ہوم پیج پر نمایاں کریں',
  'Tick to put this article first in the "From our Faculty" band on the home page. The band shows three cards: pinned articles first (newest first), then the newest others. A hidden or taken-down article is never shown, pinned or not.':
    'نشان لگائیں تو یہ مضمون ہوم پیج کی "From our Faculty" پٹی میں سب سے پہلے آئے گا۔ پٹی میں تین کارڈ ہوتے ہیں: پہلے نمایاں کیے گئے مضامین (نئے پہلے)، پھر باقی نئے مضامین۔ چھپایا گیا یا ہٹایا گیا مضمون نمایاں ہو تب بھی نہیں دکھایا جاتا۔',
  'Article picture':
    'مضمون کی تصویر',
  'Optional. Shown on the home band, the Articles list and the article page. Without one the band shows the author\'s public photo, then their initials. The picture needs its rights status and a description (alt text) in Media; one with blocked rights is not shown.':
    'اختیاری۔ ہوم پیج کی پٹی، مضامین کی فہرست اور مضمون کے صفحے پر دکھائی جاتی ہے۔ نہ ہو تو پٹی میں مصنف کی عوامی تصویر، پھر ان کے ابتدائی حروف دکھائے جاتے ہیں۔ تصویر کے لیے میڈیا میں حقوق کی حیثیت اور وضاحت (alt متن) ضروری ہے؛ جس کے حقوق بند ہوں وہ نہیں دکھائی جاتی۔',
  'Page layout':
    'صفحے کی ترتیب',
  'The bands on the home page, below the photographs and statistics bar. Drag the rows to put the bands in the order you want, remove a built-in band to hide it, or add a band of your own. Leave the list empty to keep the standard page; once you add rows, this list is the whole page below the statistics bar.':
    'ہوم پیج کی پٹیاں، تصاویر اور اعداد و شمار کی پٹی کے نیچے۔ قطاروں کو گھسیٹ کر پٹیوں کو اپنی پسند کی ترتیب میں رکھیں، کسی بلٹ اِن پٹی کو ہٹا کر چھپائیں، یا اپنی پٹی شامل کریں۔ معیاری صفحہ رکھنے کے لیے فہرست خالی چھوڑیں؛ قطاریں شامل کرتے ہی یہ فہرست اعداد و شمار کی پٹی کے نیچے پورا صفحہ بن جاتی ہے۔',
  'Bands':
    'پٹیاں',
  'Band':
    'پٹی',
  'Built-in band':
    'بلٹ اِن پٹی',
  'Built-in bands':
    'بلٹ اِن پٹیاں',
  'Which band':
    'کون سی پٹی',
  'A band the website already has. Its words and pictures are edited where they always were.':
    'ویب سائٹ کی موجودہ پٹی۔ اس کے الفاظ اور تصاویر وہیں بدلی جاتی ہیں جہاں پہلے بدلی جاتی تھیں۔',
  'Message from the Vice Chancellor':
    'وائس چانسلر کا پیغام',
  'Portals':
    'پورٹلز',
  'News and Events':
    'خبریں اور تقریبات',
  'From our Faculty (articles)':
    'ہماری فیکلٹی سے (مضامین)',
  'Text band':
    'متن کی پٹی',
  'Text bands':
    'متن کی پٹیاں',
  'Heading (Urdu)':
    'عنوان (اردو)',
  'Shown when a visitor switches the site to Urdu. Empty: the English words are shown.':
    'جب زائر سائٹ کو اردو پر کرے تو دکھایا جاتا ہے۔ خالی ہو تو انگریزی الفاظ دکھائے جاتے ہیں۔',
  'Plain text. A blank line starts a new paragraph.':
    'سادہ متن۔ خالی سطر سے نیا پیراگراف شروع ہوتا ہے۔',
  'Text (Urdu)':
    'متن (اردو)',
  'Button text (optional)':
    'بٹن کا متن (اختیاری)',
  'Button text (Urdu)':
    'بٹن کا متن (اردو)',
  'Button goes to':
    'بٹن کہاں لے جائے',
  'Colour of the band':
    'پٹی کا رنگ',
  'Light (the page colour)':
    'ہلکا (صفحے کا رنگ)',
  'Deep green with light text':
    'گہرا سبز، ہلکے متن کے ساتھ',
  'Picture band':
    'تصویر کی پٹی',
  'Picture bands':
    'تصویر کی پٹیاں',
  'Heading (optional)':
    'عنوان (اختیاری)',
  'From Media. It needs its rights status and a description (alt text) there; a picture with blocked rights is not shown.':
    'میڈیا سے۔ وہاں اس کی حقوق کی حیثیت اور وضاحت (alt متن) ضروری ہے؛ جس تصویر کے حقوق بند ہوں وہ نہیں دکھائی جاتی۔',
  'Caption (optional)':
    'کیپشن (اختیاری)',
  'Caption (Urdu)':
    'کیپشن (اردو)',
  'Cards band':
    'کارڈز کی پٹی',
  'Cards bands':
    'کارڈز کی پٹیاں',
  'One to 4 cards, side by side. Drag to reorder.':
    'ایک سے 4 کارڈ، پہلو بہ پہلو۔ ترتیب بدلنے کے لیے گھسیٹیں۔',
  'Title (Urdu)':
    'ٹائٹل (اردو)',
  'Card goes to (optional)':
    'کارڈ کہاں لے جائے (اختیاری)',
  'Portal article number': 'پورٹل میں مضمون کا نمبر',
  'The article number in the faculty portal. A message with the same number replaces this row.':
    'فیکلٹی پورٹل میں مضمون کا نمبر۔ اسی نمبر کا پیغام اس قطار کو بدل دیتا ہے۔',
  'Address name': 'پتے کا نام',
  'Fixed at the first approval; the article is at /articles/ followed by this.':
    'پہلی منظوری پر طے ہو جاتا ہے؛ مضمون /articles/ کے بعد اس نام پر ہوتا ہے۔',
  'Text as the author wrote it': 'متن جیسا مصنف نے لکھا',
  'Kept for the record. The public page draws the checked blocks below, never this text.':
    'ریکارڈ کے لیے محفوظ۔ عوامی صفحہ نیچے والے جانچے ہوئے حصے دکھاتا ہے، یہ متن کبھی نہیں۔',
  'Checked content blocks': 'جانچے ہوئے مواد کے حصے',
  'The block tree the reviewer approved. The only content the public page shows.':
    'جائزہ لینے والے کا منظور کردہ ڈھانچہ۔ عوامی صفحے پر یہی مواد دکھایا جاتا ہے۔',
  Topic: 'موضوع',
  Research: 'تحقیق',
  Teaching: 'تدریس',
  Community: 'برادری',
  Environment: 'ماحول',
  Technology: 'ٹیکنالوجی',
  Health: 'صحت',
  Culture: 'ثقافت',
  Policy: 'پالیسی',
  Students: 'طلبہ',
  'Minutes to read': 'پڑھنے کے منٹ',
  'Language of the article': 'مضمون کی زبان',
  English: 'انگریزی',
  Urdu: 'اردو',
  'Department as the portal named it': 'شعبہ جیسا پورٹل نے لکھا',
  'A fallback name only. The department shown on the site is the author\u2019s department.':
    'صرف متبادل نام۔ سائٹ پر دکھایا جانے والا شعبہ مصنف کا شعبہ ہے۔',
  Author: 'مصنف',
  'Approved on': 'منظوری کی تاریخ',
  'On the website': 'ویب سائٹ پر',
  'Taken down': 'ہٹایا گیا',
  // --- Offices: page content group (slice 3bk). Draft Urdu, same status as the rest of this file.
  'The sections of the office page. Plain text only: no links in sentences, no formatting. A part left empty shows the standard text for that section.':
    'دفتر کے صفحے کے حصے۔ صرف سادہ متن: جملوں میں لنک نہیں، کوئی فارمیٹنگ نہیں۔ جو حصہ خالی چھوڑا جائے اس میں اس حصے کا معیاری متن نظر آتا ہے۔',
  'Opening line': 'ابتدائی سطر',
  'One sentence in the card at the top of the page.': 'صفحے کے اوپر کارڈ میں ایک جملہ۔',
  'About the office': 'دفتر کے بارے میں',
  'Plain paragraphs, up to 6.': 'سادہ پیراگراف، زیادہ سے زیادہ 6۔',
  Figures: 'اعداد و شمار',
  'Short numbers shown at the top, for example "Since 2012". Up to 4.':
    'اوپر دکھائے جانے والے مختصر اعداد، مثلاً "2012 سے"۔ زیادہ سے زیادہ 4۔',
  Figure: 'عدد',
  'Number or short text': 'عدد یا مختصر متن',
  'What it counts': 'یہ کیا گنتا ہے',
  'Services heading': 'خدمات کا عنوان',
  'The heading above the services. Leave empty for "Services".':
    'خدمات کے اوپر کا عنوان۔ "خدمات" کے لیے خالی چھوڑیں۔',
  Services: 'خدمات',
  'What the office does, each with an icon. Up to 12.':
    'دفتر کیا کام کرتا ہے، ہر ایک کے ساتھ ایک آئیکن۔ زیادہ سے زیادہ 12۔',
  Service: 'خدمت',
  Statements: 'بیانات',
  'For example the vision and the mission. Up to 3.': 'مثلاً وژن اور مشن۔ زیادہ سے زیادہ 3۔',
  Statement: 'بیان',
  'Separate paragraphs with a blank line.': 'پیراگراف کو خالی سطر سے الگ کریں۔',
  Lists: 'فہرستیں',
  'Plain lists with a heading: programmes, objectives, documents the page names. Up to 20.':
    'عنوان کے ساتھ سادہ فہرستیں: پروگرام، مقاصد، وہ دستاویزات جن کا صفحہ ذکر کرتا ہے۔ زیادہ سے زیادہ 20۔',
  List: 'فہرست',
  Items: 'اندراجات',
  'One line each. Up to 150.': 'ہر ایک ایک سطر میں۔ زیادہ سے زیادہ 150۔',
  'Note under the list': 'فہرست کے نیچے نوٹ',
  'Only for the downloads page.': 'صرف ڈاؤن لوڈ کے صفحے کے لیے۔',
  'Link for the whole list': 'پوری فہرست کا لنک',
  'Dates heading': 'تاریخوں کا عنوان',
  'Leave empty for "Dates".': '"تاریخیں" کے لیے خالی چھوڑیں۔',
  Dates: 'تاریخیں',
  'Dated items, oldest first. Up to 20.':
    'تاریخ والے اندراجات، سب سے پرانا پہلے۔ زیادہ سے زیادہ 20۔',
  Date: 'تاریخ',
  'Year-month-day, as the university writes it.': 'سال-ماہ-دن، جیسے جامعہ لکھتی ہے۔',
  'Where to go': 'کہاں جانا ہے',
  'Portals, forms and pages the office points to. Up to 12.':
    'پورٹل، فارم اور وہ صفحات جن کی طرف دفتر رہنمائی کرتا ہے۔ زیادہ سے زیادہ 12۔',
  'Names and titles shown under "Who to ask". No telephone or e-mail here. Up to 24.':
    'نام اور عہدے جو "کس سے پوچھیں" کے نیچے دکھائے جاتے ہیں۔ یہاں ٹیلیفون یا ای میل نہ لکھیں۔ زیادہ سے زیادہ 24۔',
}

/**
 * English text left as it is on purpose: Payload's own system collections an editor never opens
 * (job queue, locked documents, preferences, migrations, key-value store), the technical words Payload
 * adds to uploads, image size names, hidden
 * change-detection fields, internal ids, developer task names and the email-address examples. The
 * coverage test fails for any other English text without an Urdu entry above.
 */
export const INTERNAL_ENGLISH: readonly string[] = [
  // Technical words Payload adds to every upload and image size after the plugins have run
  'URL',
  'Thumbnail URL',
  'MIME Type',
  'Folder',
  'ID',
  'Id',
  'Doc',
  'Doc Url',
  'Meta',
  'Relation To',
  'Category I D',
  'Block Name',
  'Content fingerprint',
  'Source fingerprint',
  'Populated Authors',
  'Populated Author',
  'thumbnail',
  'square',
  'small',
  'medium',
  'large',
  'xlarge',
  'og',
  // Hidden text fields of the search record, never shown in Admin or any API response (ADR-0037)
  'Body Text',
  'Body Folded',
  // Hidden storage fields the media adapter adds in every environment (slice 3t, ADR-0014)
  'Prefix',
  '_object Key',
  'Sizes',
  'Thumbnail',
  'Square',
  'Small',
  'Medium',
  'Large',
  'Xlarge',
  'Og',
  // Payload system collections and their fields
  'System',
  'Payload Kv',
  'Payload Kvs',
  'Payload Job',
  'Payload Jobs',
  'Payload Jobs Stats',
  'Payload Locked Document',
  'Payload Locked Documents',
  'Payload Preference',
  'Payload Preferences',
  'Payload Migration',
  'Payload Migrations',
  'Key',
  'Data',
  'Input',
  'Output',
  'State',
  'Queue',
  'Batch',
  'Stats',
  'Error',
  'Log',
  'Logs',
  'Processing',
  'Wait Until',
  'Task Status',
  'Task Slug',
  'Task I D',
  'Completed At',
  'Executed At',
  'Total Tried',
  'Has Error',
  'Global Slug',
  'Folder Type',
  'Documents And Folders',
  'inline',
  'lifecycleSweep',
  'schedulePublish',
  'failed',
  'succeeded',
  'Input data provided to the job',
  'If hasError is true this job will not be retried',
  'If hasError is true, this is the error that caused it',
  'Task execution log',
  // Examples of an email address, not words
  '"Email Sender" <sender@email.com>',
  '"Reply To" <reply-to@email.com>',
  '"Email From" <email-from@email.com>',
]
