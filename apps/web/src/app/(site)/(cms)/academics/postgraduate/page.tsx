import { PageProfileRoute, pageProfileMetadata } from '@/site/organisation/routes'

export const revalidate = 300

export const metadata = pageProfileMetadata('postgraduate-programmes')
export default function Page() {
  return <PageProfileRoute slug="postgraduate-programmes" />
}
