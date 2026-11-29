import Image from 'next/image'
import React from 'react'

import './index.scss'

/**
 * The crest and name at the top of the left menu (slice 3aw), as in the owner's mockup. Static: no data, no
 * links, so it can sit first in `beforeNavLinks` for every role.
 */
export default function NavBrand(): React.ReactElement {
  return (
    <div className="nav-brand">
      <Image
        src="/images/crest.png"
        alt=""
        width={56}
        height={56}
        className="nav-brand__crest"
        priority
      />
      <p className="nav-brand__text">
        <span className="nav-brand__short">UOS</span>
        <span className="nav-brand__name">University of Swat</span>
      </p>
    </div>
  )
}
