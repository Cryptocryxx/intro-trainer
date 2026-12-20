import type { Deck } from './types';

// [Titel, Interpret, Originaljahr, Spotify-Jahr (z. B. vom Best-of)]
const SONGS: [string, string, number, number?][] = [
  ['Johnny B. Goode', 'Chuck Berry', 1958, 1986],
  ['Like a Rolling Stone', 'Bob Dylan', 1965],
  ['Yesterday', 'The Beatles', 1965, 2000],
  ['Good Vibrations', 'The Beach Boys', 1966, 2003],
  ['Respect', 'Aretha Franklin', 1967, 1994],
  ['Hey Jude', 'The Beatles', 1968, 2000],
  ['Superstition', 'Stevie Wonder', 1972],
  ['Waterloo', 'ABBA', 1974, 1992],
  ['Bohemian Rhapsody', 'Queen', 1975],
  ['Dancing Queen', 'ABBA', 1976, 1992],
  ["Stayin' Alive", 'Bee Gees', 1977],
  ['I Will Survive', 'Gloria Gaynor', 1978],
  ['Le Freak', 'Chic', 1978],
  ['Africa', 'Toto', 1982],
  ['Girls Just Want to Have Fun', 'Cyndi Lauper', 1983],
  ['Dancing in the Dark', 'Bruce Springsteen', 1984],
  ["Livin' on a Prayer", 'Bon Jovi', 1986],
  ["Sweet Child O' Mine", "Guns N' Roses", 1987],
  ['Like a Prayer', 'Madonna', 1989],
  ['Vogue', 'Madonna', 1990],
  ['Smells Like Teen Spirit', 'Nirvana', 1991, 2002],
  ['Creep', 'Radiohead', 1992],
  ['Wonderwall', 'Oasis', 1995],
  ['No Scrubs', 'TLC', 1999],
  ['Crazy in Love', 'Beyoncé, JAY-Z', 2003],
  ['Seven Nation Army', 'The White Stripes', 2003],
  ['Rehab', 'Amy Winehouse', 2006],
  ["Hips Don't Lie", 'Shakira, Wyclef Jean', 2006],
  ['Rolling in the Deep', 'Adele', 2010],
  ['Get Lucky', 'Daft Punk, Pharrell Williams, Nile Rodgers', 2013],
  ['Uptown Funk', 'Mark Ronson, Bruno Mars', 2014],
  ['Shape of You', 'Ed Sheeran', 2017],
  ['Blinding Lights', 'The Weeknd', 2019],
  ['bad guy', 'Billie Eilish', 2019],
  ['Levitating', 'Dua Lipa', 2020],
  ['As It Was', 'Harry Styles', 2022],
  ['Flowers', 'Miley Cyrus', 2023],
];

export const DEMO_ORIGINAL_YEARS = new Map<string, number>();

export function demoDeck(): Deck {
  const cards = SONGS.map(([title, artist, year, spotifyYear], i) => {
    const id = `demo${String(i).padStart(2, '0')}`;
    DEMO_ORIGINAL_YEARS.set(id, year);
    return {
      id,
      uri: `spotify:track:${id}`,
      title,
      rawTitle: title,
      artist,
      primaryArtist: artist.split(', ')[0],
      spotifyYear: spotifyYear ?? year,
      album: '',
    };
  });
  return { playlistId: 'demo', name: 'Partyklassiker', cards, loadedAt: Date.now() };
}
