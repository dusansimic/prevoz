/**
 * Decorative home art: a train on a bridge, with a sun by day and a crescent by
 * night. It takes the free height of a flex column and hides on short screens.
 * At 1024px and above it is 200px high.
 */
export function RailScene() {
  return (
    <div className="mt-auto max-h-56 sm:max-h-60 flex-[1_0_120px] overflow-hidden lg:mt-2 lg:h-50 lg:flex-none [@media(max-height:599px)]:hidden">
      <svg
        viewBox="0 0 390 154"
        preserveAspectRatio="xMaxYMax slice"
        aria-hidden="true"
        className="block size-full"
      >
        <circle className="fill-sun" cx="305" cy="54" r="42" />
        <circle className="hidden dark:block fill-sky" cx="287" cy="40" r="36" />
        <path
          className="stroke-mist"
          d="M20 48h53m-24-6h42m113-14h25m-11-5h21m98 24h43"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          className="fill-far"
          d="M0 60q36-10 69 2t76-3q38-18 80 0t67 0q28-13 56-5t42-3v91H0Z"
        />
        <path
          className="fill-hill"
          d="M0 82q38-16 83-9t82 0q45-13 86 0t69-4q31-17 70-1v65H0Z"
        />
        <g className="fill-ridge">
          <path d="M0 91Q30 75 84 91t80 4Q211 77 264 94t126-12v50H0Z" />
          <path d="M308 89V71h6v-5h3v-4h3v4h3v5h10v-6h4V48l2-11 2 11v17h5v8h6v-4h10v20Z" />
          <path d="M357 88l5-21 3 16 4-23 4 21 4-14 6 22zm-98-2 5-18 4 16 4-13 5 20z" />
        </g>
        <path className="fill-river" d="M0 118H390V154H0Z" />
        <path className="fill-ridge" d="M0 117h148l-23 5H0zm390-3h-88l27 8h61z" />
        <path
          className="stroke-mist"
          d="M67 129h42m-71-3h18m127 11h47m-31 5h17m-86 6h40m68-21h25m72 12h31"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          className="stroke-sun"
          d="M274 122h50m-38 4h47m-60 7h38m-17 6h24m-37 5h21"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <g className="fill-trestle">
          <path d="M0 101h390v6H0zm0 9h390v2H0z" />
          <path
            d="M0 105h390v13q-25-13-48 0v13h-9v-13q-38-17-75 0v17h-9v-17q-38-17-75 0v17h-9v-17q-38-17-75 0v13h-9v-13q-38-17-75 0v9H0Z"
            fillRule="evenodd"
          />
          <path className="fill-metal" d="M0 106h390v2H0" />
          <path d="M25 101V39h2v62m109 0V39h2v62m109 0V39h2v62m109 0V39h2v62" />
        </g>
        <g className="stroke-trestle" fill="none" strokeWidth="1">
          <path d="M0 47Q13 46 26 42Q81 55 137 42Q193 55 248 42Q303 55 359 42Q380 48 390 47M0 56H390M26 43l15 13M137 43l15 13M248 43l15 13M359 43l15 13" />
          <path d="M65 48v8m33-8v8m77-8v8m34-8v8m76-8v8m35-8v8" />
          <path d="M132 74l-11-11 17-7m-7 0h14" strokeWidth="2" />
        </g>
        <path className="fill-metal" d="M0 75h195q19 0 30 7l24 13q2 3-4 4H0" />
        <path
          className="fill-cab"
          d="M0 81h185v10H0zm194-4h13q10 0 21 7l13 7h-24q-5 0-8-3z"
        />
        <path className="fill-gold" d="M0 92h203l27 4H0z" />
        <path className="fill-cab" d="M0 97h234l-6 4H0z" />
        <path
          className="stroke-metal"
          d="M9 80v11m16-11v11m16-11v11m56-11v11m16-11v11m16-11v11m16-11v11m16-11v11"
          strokeWidth="2"
        />
        <path className="stroke-cab" d="M68 75v24" strokeWidth="4" />
        <path
          className="fill-metal stroke-ridge"
          d="M54 97V79h9v18m11 0V79h9v18m90 0V79h10v18"
        />
        <path className="fill-cab" d="M56 81h5v9h-5zm20 0h5v9h-5zm99 0h6v9h-6z" />
        <path className="fill-gold" d="M231 93h10l4 2h-7z" />
        <path
          className="fill-trestle"
          d="M0 154v-35l10 2 7-19 5 19 5-11 5 16 5-8 7 13 27 8 10 9 35 6zm390 0v-42l-8 6-6-18-6 22-4-8-6 17-38 11-4-4-3 6-47 10Z"
        />
      </svg>
    </div>
  );
}
