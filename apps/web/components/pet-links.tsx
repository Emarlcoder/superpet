import { CatalogLink } from './catalog-link';

function Portrait({ dog }: { dog: boolean }) {
  return (
    <svg
      viewBox="0 0 200 170"
      aria-hidden="true"
      className="pet-portrait"
      fill="#172f3e"
    >
      <circle cx="100" cy="110" r="86" fill={dog ? '#ffca54' : '#7ed8ce'} />
      <path
        fill="white"
        d="m20 37 3 10 10 3-10 3-3 10-3-10-10-3 10-3zm149-25 3 11 11 3-11 3-3 11-3-11-11-3 11-3z"
      />
      <g transform={dog ? 'rotate(8 100 95)' : 'rotate(-7 100 95)'}>
        <path fill={dog ? '#be622c' : '#324d65'} d="M46 190q0-76 54-76t54 76" />
        <path fill="#fff8ed" d="M72 190q0-58 28-58t28 58" />
        <path fill="#c7050e" d="M53 122q47 12 94 0l-5 22-42 22-42-22z" />
        <circle cx="100" cy="149" r="6" fill="#ffe168" />
        {dog ? (
          <g>
            <path
              fill="#804124"
              d="M70 41Q33 12 18 58T28 111Q50 113 70 41M130 41Q167 12 182 58T172 111Q150 113 130 41"
            />
            <path
              fill="#e88a3e"
              d="M42 82Q44 25 100 25T158 82Q174 140 100 140T42 82"
            />
            <path
              fill="#fff8ed"
              d="M91 26q-4 58-19 65c-38 20-6 51 28 51s66-31 28-51q-15-7-19-65z"
            />
            <path
              fill="#f57980"
              stroke="#4f2e27"
              strokeWidth="3"
              d="M88 111v12a12 12 0 0 0 24 0v-12"
            />
            <path d="M87 94q0-8 13-8t13 8q-13 20-26 0" />
            <path
              stroke="#804124"
              strokeWidth="5"
              strokeLinecap="round"
              d="m64 61 9-3m63 3-9-3"
            />
          </g>
        ) : (
          <g>
            <path
              fill="#324d65"
              d="M43 78Q31-3 48 10l37 28q15-3 30 0l37-28q17-13 5 68c22 82-136 82-114 0"
            />
            <path fill="#ffac9b" d="M51 58 47 23l26 22zm98 0 4-35-26 22z" />
            <path
              fill="#fff8ed"
              d="M100 62q9 27 33 36t8 28q-41 29-82 0-16-19 8-28t33-36"
            />
            <path fill="#fc867c" d="M91 97q-1-5 9-5t9 5l-9 8z" />
            <path
              d="m58 102-35-6m35 15-35 6m119-15 35-6m-35 15 35 6"
              fill="none"
              stroke="#172f3e"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        )}
        {[70, 130].map((x) => (
          <g key={x}>
            <ellipse
              cx={x}
              cy="78"
              rx="9"
              ry="11"
              fill={dog ? '#fff8ed' : '#ffda79'}
            />
            <ellipse cx={x} cy="78" rx="6" ry="9" />
            <circle cx={x - 2} cy="74" r="2.5" fill="white" />
          </g>
        ))}
        <path
          d="M100 103v6q-9 12-18 2m18-2q9 12 18 2"
          fill="none"
          stroke="#172f3e"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function PetLinks() {
  return (
    <section className="home-section pet-selection" aria-labelledby="pet-title">
      <div className="section-heading">
        <h2 id="pet-title">Comprá por mascota</h2>
        <CatalogLink>Ver todo</CatalogLink>
      </div>
      <div className="pet-links">
        {(['dog', 'cat'] as const).map((species) => (
          <CatalogLink key={species} selection={{ species }}>
            <h3>
              {species === 'dog' ? 'Perros' : 'Gatos'}{' '}
              <span aria-hidden="true">→</span>
            </h3>
            <Portrait dog={species === 'dog'} />
          </CatalogLink>
        ))}
      </div>
    </section>
  );
}
