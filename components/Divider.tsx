export function Blossom() {
  return (
    <svg viewBox="-13 -13 26 26" width="24" height="24" aria-hidden="true" focusable="false">
      <g>
        {[0, 1, 2, 3, 4].map((i) => (
          <ellipse
            key={i}
            cx="0"
            cy="-6"
            rx="3.6"
            ry="6.4"
            transform={`rotate(${72 * i})`}
            fill="#e89ab5"
            fillOpacity=".55"
            stroke="#c8587f"
            strokeOpacity=".5"
            strokeWidth=".6"
          />
        ))}
        <circle r="2.2" fill="#f0c24a" fillOpacity=".8" />
      </g>
    </svg>
  )
}

export default function Divider({ center, style }: { center?: boolean; style?: React.CSSProperties }) {
  return (
    <div className={'divider' + (center ? ' c' : '')} style={style} aria-hidden="true">
      <span className="dl" />
      <Blossom />
      <span className="dl r" />
    </div>
  )
}
