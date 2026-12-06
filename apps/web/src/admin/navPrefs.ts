import type { ServerProps } from 'payload'

/**
 * Was a menu section left closed? Payload keeps this under the "nav" preference, per section label. The sections Payload
 * draws read it themselves; the two we draw (Home Page and Accounts) read it here. Open when nothing is saved.
 */
export async function navGroupIsOpen(
  payload: ServerProps['payload'],
  userId: unknown,
  label: string,
): Promise<boolean> {
  try {
    const found = await payload.find({
      collection: 'payload-preferences',
      where: {
        and: [
          { key: { equals: 'nav' } },
          { 'user.value': { equals: userId as string | number } },
          { 'user.relationTo': { equals: 'users' } },
        ],
      },
      limit: 1,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
    const value = (
      found.docs[0] as { value?: { groups?: Record<string, { open?: boolean }> } } | undefined
    )?.value
    return value?.groups?.[label]?.open ?? true
  } catch {
    return true
  }
}
