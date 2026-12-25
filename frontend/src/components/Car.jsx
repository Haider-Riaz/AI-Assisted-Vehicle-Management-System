// top view, nose to the right
export default function Car({ className = '' }) {
  return (
    <svg viewBox="0 0 120 56" className={className} aria-hidden="true">
      {/* wheels */}
      <g fill="#0b1622">
        <rect x="19" y="1.5" width="20" height="8" rx="2.5" />
        <rect x="19" y="46.5" width="20" height="8" rx="2.5" />
        <rect x="83" y="2.5" width="18" height="7.5" rx="2.5" />
        <rect x="83" y="46" width="18" height="7.5" rx="2.5" />
      </g>

      {/* body */}
      <path
        d="M9 13 C13 7 24 5 36 5 C46 5 50 8 58 8 C68 8 74 5.5 84 6 C98 7 110 13 114.5 21 C116.5 25 116.5 31 114.5 35 C110 43 98 49 84 50 C74 50.5 68 48 58 48 C50 48 46 51 36 51 C24 51 13 49 9 43 C6 37 6 19 9 13 Z"
        fill="#268dd9"
      />
      <path
        d="M9 43 C13 49 24 51 36 51 C46 51 50 48 58 48 C68 48 74 50.5 84 50 C98 49 110 43 114.5 35 C108 41 96 44.5 84 44.5 L30 45.5 C20 45.5 13 45 9 43 Z"
        fill="#14609e"
      />
      <path d="M66 24 H114.9 M66 32 H114.9" stroke="#e6eff7" strokeWidth="2.6" />
      <path
        d="M80 13.5 C92 14 102 17 108 21.5 M80 42.5 C92 42 102 39 108 34.5"
        fill="none"
        stroke="#14609e"
        strokeWidth="1.2"
      />

      {/* cabin */}
      <path
        d="M27 14 C40 11.5 58 11.5 68 14.5 C76 20 76 36 68 41.5 C58 44.5 40 44.5 27 42 C22 36 22 20 27 14 Z"
        fill="#0c2032"
      />
      <path
        d="M37 17.5 C45 16.2 52 16.2 57 17.5 C60 23 60 33 57 38.5 C52 39.8 45 39.8 37 38.5 C34.5 33 34.5 23 37 17.5 Z"
        fill="#3a9de6"
      />
      <path d="M35.5 24 H59.2 M35.5 32 H59.2" stroke="#e6eff7" strokeWidth="2.6" />
      <path
        d="M63 17 C68 22 69 28 68.5 32"
        fill="none"
        stroke="#6d93b1"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M66 12.5 L69 8.2 L72.5 9 L71 13.5 Z M66 43.5 L69 47.8 L72.5 47 L71 42.5 Z"
        fill="#14609e"
      />

      {/* wing */}
      <rect x="4" y="8" width="6.5" height="40" rx="2" fill="#0c2032" />
      <path d="M10.5 12 h3 v7 h-3 Z M10.5 37 h3 v7 h-3 Z" fill="#f2604a" />

      {/* headlights */}
      <path
        d="M101 12 C107 14.5 111 17.5 113 21 L107 19.5 C104 17.5 102 15 101 12 Z M101 44 C107 41.5 111 38.5 113 35 L107 36.5 C104 38.5 102 41 101 44 Z"
        fill="#f3fbff"
      />
    </svg>
  )
}
