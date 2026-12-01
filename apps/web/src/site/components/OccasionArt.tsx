import type { EffectiveTheme } from '../../governance/specialDays'
import styles from './OccasionArt.module.css'

/* Ornaments for special days (governance/specialDays.ts). Pure drawing: no data, no hooks, so server and client can both use
   them. Colours come from the site tokens. Everything is decorative (aria-hidden) and still unless the visitor has not asked
   for reduced motion. A quiet day (theme "calm") draws no festive art at all: only the small black mourning ribbon. */

type EmblemProps = { theme: EffectiveTheme; className?: string }

/** A 24-unit emblem for the theme. It takes its colour from the text colour except the flag and the ribbon. */
export function Emblem({ theme, className }: EmblemProps) {
  const common = { viewBox: '0 0 24 24', className, 'aria-hidden': true, focusable: false } as const
  switch (theme) {
    case 'crescent':
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          <path d="M17.5 3.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
        </svg>
      )
    case 'national':
      return (
        <svg {...common}>
          <rect x="3.6" y="2.5" width="1.8" height="19" rx=".9" fill="currentColor" />
          <rect x="5.4" y="4" width="15.6" height="11" rx="1" fill="var(--forest-soft)" />
          <rect x="5.4" y="4" width="3.9" height="11" rx="1" fill="var(--ivory)" />
          <path d="M15.4 6.6a3.1 3.1 0 1 0 2.2 5.4 2.5 2.5 0 1 1-2.2-5.4Z" fill="var(--ivory)" />
          <path d="M17.9 8.1l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="var(--ivory)" />
        </svg>
      )
    case 'learning':
      return (
        <svg {...common} fill="currentColor">
          <path d="M2.5 5.5C5.600 4.200 9 4.300 12 6.200c3-1.900 6.400-2 9.500-.7v13c-3.100-1.300-6.500-1.200-9.500.7-3-1.900-6.400-2-9.500-.7z" />
          <path d="M12 6.500v12.500" stroke="var(--forest-deep)" strokeWidth="1.2" fill="none" />
        </svg>
      )
    case 'nature':
      return (
        <svg {...common} fill="currentColor">
          <path d="M1.500 20l7-12 4.200 7 2.300-3.600L22.500 20z" />
          <path d="M19.500 2.500c-3.600 0-6 2.200-6 5.500 3.600 0 6-2.200 6-5.500z" />
        </svg>
      )
    case 'calm':
      // The awareness ribbon in black: a loop that crosses into two tails.
      return (
        <svg {...common}>
          <path
            d="M12 2.200c-2.800 0-4.600 1.800-4.600 4.100 0 2.300 1.600 4 3.200 6l-4.600 8.800 3.100-.6 2.100-3.700.8-1.500.8 1.500 2.100 3.700 3.100.6-4.600-8.800c1.600-2 3.200-3.700 3.200-6 0-2.300-1.800-4.100-4.600-4.100z"
            fill="black"
            stroke="var(--ivory)"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'sparkle':
    default:
      return (
        <svg {...common} fill="currentColor">
          <path d="M11 3l2.300 6.700L20 12l-6.700 2.300L11 21l-2.300-6.700L2 12l6.700-2.300z" />
          <path d="M19 2.500l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z" />
        </svg>
      )
  }
}

/* ---------- the wide decoration above a greeting card ---------- */

const W = 400
// Bunting: triangles hanging along a gentle curve (a quadratic curve from (0,6) through (200,46) to (400,6)).
const bunting = Array.from({ length: 13 }, (_, i) => {
  const t = (i + 0.5) / 13
  const x = 2 * (1 - t) * t * 200 * 1 + t * t * W // control x = 200
  const y = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 46 + t * t * 6
  return { x, y, fill: ['var(--gold)', 'var(--ivory)', 'var(--forest-soft)'][i % 3], d: (i % 5) * 0.25 }
})

const lanterns = [
  { x: 64, drop: 18, size: 1, delay: 0 },
  { x: 200, drop: 36, size: 1.25, delay: -1.1 },
  { x: 336, drop: 22, size: 0.95, delay: -2.2 },
]

const sparks = [
  [30, 46, 9], [88, 18, 6], [140, 54, 11], [206, 14, 7], [262, 50, 8], [318, 20, 12], [372, 52, 7], [350, 8, 5], [112, 6, 5],
] as const

const drifters = [
  [40, 4, 0], [120, 10, -2], [210, 2, -4], [290, 12, -1], [360, 6, -3],
] as const

export function Backdrop({ theme }: { theme: EffectiveTheme | null }) {
  if (!theme || theme === 'calm') return null
  return (
    <svg
      className={`${styles.backdrop} ${styles[theme]}`}
      viewBox={`0 0 ${W} 96`}
      preserveAspectRatio="xMidYMin meet"
      aria-hidden="true"
      focusable="false"
    >
      {theme === 'crescent' && (
        <>
          <g transform="translate(-80 -8)">
            <path d="M338 38a15 15 0 1 0 22 21 18 18 0 0 1-22-21Z" fill="var(--gold)" className={styles.twinkle} style={{ ['--d' as string]: '-0.6s', transformOrigin: '349px 50px' }} />
          </g>
          {lanterns.map((l) => (
            <g key={l.x} transform={`translate(${l.x} 0)`}>
              <g className={styles.swing} style={{ ['--d' as string]: `${l.delay}s` }}>
                <path d={`M0 0V${l.drop}`} stroke="var(--gold)" strokeWidth="1.4" />
                <g transform={`translate(0 ${l.drop}) scale(${l.size})`}>
                  <rect x="-6" y="0" width="12" height="4" rx="1.5" fill="var(--gold)" />
                  <path d="M-10 4h20l-2.500 24q-7.500 6-15 0z" fill="var(--gold)" />
                  <path d="M-5.500 8h11l-1.600 15q-3.900 3-7.800 0z" fill="var(--gold-light)" className={styles.glow} />
                  <path d="M0 29v7" stroke="var(--gold)" strokeWidth="1.4" />
                  <circle cx="0" cy="38" r="2" fill="var(--gold)" />
                </g>
              </g>
            </g>
          ))}
        </>
      )}
      {theme === 'national' && (
        <g className={styles.sway}>
          <path d={`M0 6Q200 46 ${W} 6`} fill="none" stroke="var(--ivory)" strokeOpacity=".7" strokeWidth="1.2" />
          {bunting.map((b, i) => (
            <path
              key={i}
              d={`M${b.x - 11} ${b.y} h22 l-11 26z`}
              fill={b.fill}
              className={styles.flap}
              style={{ ['--d' as string]: `${-b.d}s`, transformOrigin: `${b.x}px ${b.y}px` }}
            />
          ))}
        </g>
      )}
      {theme === 'sparkle' &&
        sparks.map(([x, y, r], i) => (
          <path
            key={i}
            d={`M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3} -${r * 0.7} ${r * 0.3} -${r * 0.3} ${r * 0.7} -${r * 0.3} -${r * 0.7} -${r * 0.7} -${r * 0.3} ${r * 0.7} -${r * 0.3}z`}
            fill={i % 2 ? 'var(--gold-light)' : 'var(--gold)'}
            className={styles.twinkle}
            style={{ ['--d' as string]: `${-(i * 0.45)}s`, transformOrigin: `${x}px ${y}px` }}
          />
        ))}
      {theme === 'learning' && (
        <>
          <g transform="translate(40 8) scale(1.9)">
            <g className={styles.bob} style={{ ['--d' as string]: '0s' }} fill="var(--gold)">
              <path d="M0 2C3 .8 6 .9 9 2.700c3-1.800 6-1.900 9-.7v12c-3-1.200-6-1.100-9 .7-3-1.800-6-1.900-9-.7z" />
              <path d="M9 3.200v12" stroke="var(--forest-deep)" strokeWidth=".7" fill="none" />
            </g>
          </g>
          <g transform="translate(318 4) rotate(24)">
            <g className={styles.bob} style={{ ['--d' as string]: '-1.3s' }}>
              <rect x="0" y="0" width="7" height="40" rx="1.500" fill="var(--gold-light)" />
              <path d="M0 40h7l-3.500 9z" fill="var(--ivory)" />
              <rect x="0" y="0" width="7" height="7" rx="1.500" fill="var(--ivory)" fillOpacity=".7" />
            </g>
          </g>
          <path className={styles.twinkle} d="M178 12l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="var(--gold)" style={{ ['--d' as string]: '-0.5s', transformOrigin: '178px 23px' }} />
          <path className={styles.twinkle} d="M120 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="var(--gold-light)" style={{ ['--d' as string]: '-1.7s', transformOrigin: '120px 37px' }} />
        </>
      )}
      {theme === 'nature' && (
        <>
          <path d="M0 44V30l46-18 36 14 50-24 52 28 54-20 60 18 44-12 58 14V44z" fill="var(--ivory)" fillOpacity=".1" />
          {drifters.map(([x, y, d], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <path
                d="M0 0c9-1 15 4 14 13-9 1-15-4-14-13z"
                fill={i % 2 ? 'var(--gold)' : 'var(--forest-soft)'}
                stroke="var(--ivory)"
                strokeOpacity=".35"
                className={styles.drift}
                style={{ ['--d' as string]: `${d}s` }}
              />
            </g>
          ))}
        </>
      )}
    </svg>
  )
}

/** A faint lattice of eight-point stars for a greeting slide that has no photograph (not for a quiet day). */
export function StarPattern() {
  return (
    <svg className={styles.pattern} width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="occ-star" width="64" height="64" patternUnits="userSpaceOnUse">
          <path d="M32 6l6.200 15.800L54 28l-15.800 6.200L32 50l-6.200-15.800L10 28l15.800-6.200z" fill="none" stroke="var(--gold)" strokeWidth="1" />
          <circle cx="0" cy="0" r="2" fill="var(--gold)" />
          <circle cx="64" cy="0" r="2" fill="var(--gold)" />
          <circle cx="0" cy="64" r="2" fill="var(--gold)" />
          <circle cx="64" cy="64" r="2" fill="var(--gold)" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#occ-star)" />
    </svg>
  )
}
