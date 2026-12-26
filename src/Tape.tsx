export function Tape() {
  return (
    <svg className="tape" viewBox="0 0 550 320" aria-hidden="true">
      <defs>
        <linearGradient id="shell" x2=".3" y2="1">
          <stop stopColor="#494949" />
          <stop offset=".45" stopColor="#1f1f20" />
          <stop offset="1" stopColor="#101011" />
        </linearGradient>
        <linearGradient id="edge">
          <stop stopColor="#151515" />
          <stop offset=".13" stopColor="#555" />
          <stop offset=".19" stopColor="#121212" />
          <stop offset=".94" stopColor="#080808" />
          <stop offset="1" stopColor="#444" />
        </linearGradient>
        <g id="reel">
          <circle r="23" fill="#121212" stroke="#a9a69a" strokeWidth="2" />
          <circle r="17" stroke="#f3edda" strokeWidth="5" fill="#ffce39" />
          {Array.from({ length: 6 }, (_, i) => (
            <rect
              key={i}
              x="-3"
              y="-17"
              width="6"
              height="7"
              fill="#f3edda"
              transform={"rotate(" + 60 * i + ")"}
            />
          ))}
        </g>
        <g id="bolt">
          <circle r="5" fill="#080808" stroke="#606060" />
          <path d="M-3 0H3M0 -3V3" stroke="#aaa" transform="rotate(32)" />
        </g>
      </defs>
      <path
        d="M430 192C552 245 575 46 508 48C447 50 513 156 543 209S480 300 396 256S184 327 94 269S139 159 137 232S175 303 258 238"
        stroke="#191919"
        strokeWidth="6"
        fill="none"
      />
      <g transform="translate(135 55) rotate(-13 155 96)">
        <rect y="10" width="312" height="198" rx="14" fill="url(#edge)" />
        <rect
          width="312"
          height="196"
          rx="12"
          fill="url(#shell)"
          stroke="#090909"
          strokeWidth="3"
        />
        <rect
          x="4"
          y="4"
          width="304"
          height="187"
          rx="9"
          stroke="#666"
          fill="none"
        />
        {Array.from({ length: 38 }, (_, i) => (
          <path
            key={i}
            d={"M6 " + (20 + i * 4) + "h300"}
            stroke="#080808"
            opacity=".8"
          />
        ))}
        <rect
          x="16"
          y="12"
          width="280"
          height="138"
          rx="14"
          fill="#111"
          stroke="#555"
        />
        <rect x="21" y="17" width="270" height="128" rx="10" fill="#f3eddc" />
        <rect x="31" y="26" width="27" height="27" rx="3" fill="#191919" />
        <text x="36" y="47" fill="white" fontSize="21" fontWeight="900">
          A
        </text>
        <path d="M66 37H278M66 50H278" stroke="#444" />
        <path d="M21 62H291V132H21" fill="#202020" />
        {["#ffce38", "#ff922b", "#fa5726", "#de3623"].map((c, i) => (
          <rect
            key={i}
            x="21"
            y={66 + i * 13}
            height="13"
            width="270"
            fill={c}
          />
        ))}
        <rect
          x="63"
          y="58"
          width="186"
          height="69"
          rx="34"
          fill="#1b1b1b"
          stroke="#eee9dc"
          strokeWidth="3"
        />
        <rect x="125" y="75" width="62" height="34" rx="5" fill="#999585" />
        <path
          d="M126 76h19q-4 16 0 32h-19zM186 76h-10q4 16 0 32h10z"
          fill="#352722"
        />
        <use href="#reel" x="98" y="92" />
        <use href="#reel" x="214" y="92" />
        <text x="248" y="142" fontWeight="900" fontSize="12">
          C-90
        </text>
        <path
          d="M48 193L59 155H253L264 193Z"
          stroke="#606060"
          strokeWidth="2"
          fill="url(#shell)"
        />
        {[79, 113, 199, 233].map((x, i) => (
          <circle
            key={x}
            cx={x}
            cy={i === 0 || i === 3 ? 181 : 177}
            r="7"
            fill="#090909"
            stroke="#666"
          />
        ))}
        {[
          [12, 12],
          [300, 12],
          [12, 183],
          [300, 183],
          [156, 165],
        ].map(([x, y]) => (
          <use key={x + "-" + y} href="#bolt" x={x} y={y} />
        ))}
      </g>
    </svg>
  );
}
