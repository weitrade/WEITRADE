// Original still life for reduced motion and browsers without WebGL.
export function HeroStageFallback() {
  return (
    <svg viewBox="0 0 520 350" aria-hidden="true" className="size-full">
      <defs>
        <linearGradient id="bag" x2="1" y2="1"><stop stopColor="#ffffff"/><stop offset="1" stopColor="#afd6ff"/></linearGradient>
        <linearGradient id="shelf" x2="0" y2="1"><stop stopColor="#358dff"/><stop offset="1" stopColor="#063b91"/></linearGradient>
      </defs>
      <ellipse cx="260" cy="294" rx="191" ry="23" fill="#031636" opacity=".6"/>
      <path d="M72 265v15a188 34 0 0 0 376 0v-15" fill="url(#shelf)"/>
      <ellipse cx="260" cy="265" rx="188" ry="34" fill="#92bbff"/>
      <g transform="rotate(-8 250 190)">
        <path d="M165 98h171l9 158H147Z" fill="url(#bag)"/>
        <path d="m336 98 30-14 14 158-35 14Z" fill="#6ca9f5"/>
        <path d="m165 98 30-14h171l-30 14Z" fill="#4785e2"/>
        <path d="M213 117v-42a38 38 0 0 1 76 0v42" fill="none" stroke="#e1f3ff" strokeWidth="12" strokeLinecap="round"/>
        <path d="m210 162 17 45 21-31 19 31 20-45" fill="none" stroke="#004baf" strokeWidth="13" strokeLinejoin="round" strokeLinecap="round"/>
      </g>
      {[[82,188,1],[327,171,1.22]].map(([x,y,s],i)=>(
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <path fill={i ? "#428dff":"#1376eb"} d="M0 15 71 24v69L0 82Z"/>
          <path fill={i ? "#0d4096":"#08429d"} d="m71 24 24-17v69L71 93Z"/>
          <path fill={i ? "#a0caff":"#80b5ff"} d="M0 15 21 0l74 7-24 17Z"/>
          <path d="M35 87V20L58 4" stroke="#ffffff" strokeWidth="11" fill="none"/>
        </g>
      ))}
    </svg>
  );
}
