import type { ArticleTopic } from '../modules/portal/articles/types'

/** The words for the fixed topic list: shared by the admin field options and the public pages (pure, no Payload import). */
export const ARTICLE_TOPIC_LABELS: Record<ArticleTopic, string> = {
  research: 'Research',
  teaching: 'Teaching',
  community: 'Community',
  environment: 'Environment',
  technology: 'Technology',
  health: 'Health',
  culture: 'Culture',
  policy: 'Policy',
  students: 'Students',
  other: 'Other',
}
