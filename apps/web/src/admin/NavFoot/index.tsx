import React from 'react'

import './index.scss'

/**
 * The faded campus and the line under the menu, as in the owner's mockup (slice 3aw). Decorative and static:
 * the photo is the owner's, already in the repo, and the two words are the mockup's own.
 */
export default function NavFoot(): React.ReactElement {
  return (
    <div className="nav-foot" aria-hidden="true">
      <p className="nav-foot__line">
        Knowledge
        <br />
        Our Strength
      </p>
      <span className="nav-foot__rule" />
    </div>
  )
}
