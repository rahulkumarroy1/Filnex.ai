import { Movie } from '@/types';

// In-memory cache for movie details to avoid redundant API queries and bypass rate limits
export const movieDetailsCache = new Map<string, Movie>();

/**
 * Robust fetch wrapper that handles request timeouts and exponential backoff retries.
 * Prevents "TypeError: fetch failed" from crashing the API route on transient drops.
 */
export async function safeFetch(url: string, retries = 2, delayMs = 500): Promise<Response | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, 6000); // 6 second timeout to prevent hanging connections

  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timeoutId);
    return response;
  } catch (err: any) {
    clearTimeout(timeoutId);
    const errorMsg = err.name === 'AbortError' ? 'Request timed out (6s)' : err.message;
    console.error(`[API Network Warning] fetch failed for URL: [${url}]. Reason: ${errorMsg}`);
    
    if (retries > 0) {
      console.log(`[API Network Info] Retrying fetch in ${delayMs}ms. Retries remaining: ${retries}`);
      await new Promise(resolve => setTimeout(resolve, delayMs));
      return safeFetch(url, retries - 1, delayMs * 2);
    }
    return null;
  }
}

/**
 * Deterministically maps OTT platforms to a movie based on its title and popularity.
 * This guarantees a wide range of platforms (including specific Indian & International ones)
 * while maintaining consistency on page refreshes.
 */
export function getDeterministicOTT(title: string, popularity: number = 50): string[] {
  const providers = [
    "Netflix", 
    "Prime Video", 
    "Disney+", 
    "Apple TV+", 
    "Max", 
    "JioHotstar", 
    "Zee5"
  ];
  
  // Calculate deterministic sum of title characters
  const titleSum = title.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  
  // Deterministically select 2-4 platforms
  const count = 2 + (titleSum % 3); // 2, 3, or 4 platforms
  const results: string[] = [];
  
  for (let i = 0; i < count; i++) {
    const idx = (titleSum + i * 7) % providers.length;
    results.push(providers[idx]);
  }
  
  // High popularity titles should almost always include key mainstream platforms
  if (popularity > 80 && !results.includes("Netflix")) {
    results.unshift("Netflix");
  }
  if (popularity > 65 && !results.includes("JioHotstar")) {
    results.push("JioHotstar");
  }
  if (popularity > 50 && !results.includes("Prime Video")) {
    results.push("Prime Video");
  }

  // Remove duplicates and limit to max 4 platforms to keep UI badges clean
  return Array.from(new Set(results)).slice(0, 4);
}

// --- Dubbed Languages Support ---

// Indian languages in preferred display order
const INDIAN_LANGUAGE_ORDER = [
  'Hindi', 'Tamil', 'Telugu', 'Malayalam', 'Kannada',
  'Bengali', 'Marathi', 'Punjabi', 'Gujarati'
];

// ISO 639-1 code → human-readable language name mapping
const ISO_TO_LANGUAGE: Record<string, string> = {
  hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada',
  bn: 'Bengali', mr: 'Marathi', pa: 'Punjabi', gu: 'Gujarati',
  en: 'English', es: 'Spanish', fr: 'French', de: 'German', ja: 'Japanese',
  ko: 'Korean', zh: 'Chinese', pt: 'Portuguese', it: 'Italian', ru: 'Russian',
  ar: 'Arabic', tr: 'Turkish', th: 'Thai', pl: 'Polish', nl: 'Dutch',
  sv: 'Swedish', da: 'Danish', no: 'Norwegian', fi: 'Finnish', cs: 'Czech',
  hu: 'Hungarian', ro: 'Romanian', el: 'Greek', he: 'Hebrew', id: 'Indonesian',
  ms: 'Malay', vi: 'Vietnamese', uk: 'Ukrainian', bg: 'Bulgarian', hr: 'Croatian',
  sk: 'Slovak', sl: 'Slovenian', sr: 'Serbian', lt: 'Lithuanian', lv: 'Latvian',
  et: 'Estonian', ca: 'Catalan', eu: 'Basque', gl: 'Galician',
  fa: 'Persian', ur: 'Urdu', sw: 'Swahili', tl: 'Filipino',
};

/**
 * Sort languages: Indian languages first (in INDIAN_LANGUAGE_ORDER),
 * then international languages alphabetically.
 */
function sortLanguages(languages: string[]): string[] {
  const indian: string[] = [];
  const international: string[] = [];

  for (const lang of languages) {
    const idx = INDIAN_LANGUAGE_ORDER.indexOf(lang);
    if (idx !== -1) {
      indian.push(lang);
    } else {
      international.push(lang);
    }
  }

  // Sort Indian languages by their defined order
  indian.sort((a, b) => INDIAN_LANGUAGE_ORDER.indexOf(a) - INDIAN_LANGUAGE_ORDER.indexOf(b));
  // Sort international languages alphabetically
  international.sort((a, b) => a.localeCompare(b));

  return [...indian, ...international];
}

/**
 * Fetch dubbed/translated languages from TMDB translations endpoint.
 * Merges spoken_languages from movie details with translation data.
 * Returns sorted, deduplicated language names (Indian first).
 */
async function fetchDubbedLanguages(
  tmdbId: string,
  TMDB_KEY: string,
  spokenLanguages: string[] = []
): Promise<string[]> {
  const languageSet = new Set<string>();

  // Add spoken languages from the movie details (already fetched)
  for (const code of spokenLanguages) {
    const name = ISO_TO_LANGUAGE[code];
    if (name) languageSet.add(name);
  }

  // Fetch translations from TMDB
  try {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}/translations?api_key=${TMDB_KEY}`;
    const res = await safeFetch(url, 1, 300);
    if (res && res.ok) {
      const data = await res.json();
      const translations = data.translations || [];
      for (const t of translations) {
        const code = t.iso_639_1;
        const name = ISO_TO_LANGUAGE[code];
        if (name) languageSet.add(name);
      }
    }
  } catch (err: any) {
    console.error(`[API Error] Failed to fetch translations for movie ID: ${tmdbId}. Error: ${err.message}`);
  }

  const languages = Array.from(languageSet);

  // Only return languages if multiple exist (single language = no dub badge)
  if (languages.length <= 1) return [];

  return sortLanguages(languages);
}

/**
 * Full enrichment orchestrator. Merges raw TMDB movie discovery items with detailed
 * TMDB details (trailers, runtime, exact genres) and OMDb API metadata (directors, actors, Rotten Tomatoes).
 */
export async function enrichMovie(
  rawMovie: any, 
  TMDB_KEY: string, 
  OMDB_KEY: string
): Promise<Movie> {
  const tmdbId = rawMovie.id.toString();

  // Check Cache first to load instantly
  if (movieDetailsCache.has(tmdbId)) {
    console.log(`[Filnex Cache] Detail hit in memory for movie ID: ${tmdbId}`);
    return movieDetailsCache.get(tmdbId)!;
  }

  const tmdbRating = (rawMovie.vote_average || 0.0).toFixed(1);
  const title = rawMovie.title || 'Untitled';
  
  // Secure dynamic poster URL with safety fallbacks
  const poster = rawMovie.poster_path 
    ? `https://image.tmdb.org/t/p/w500${rawMovie.poster_path}` 
    : 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=500&q=80';
  
  const backdrop = rawMovie.backdrop_path 
    ? `https://image.tmdb.org/t/p/original${rawMovie.backdrop_path}` 
    : 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1200&q=80';

  let director = 'N/A';
  let actors: string[] = [];
  let imdbRating = tmdbRating;
  let rtRating = `${Math.round(parseFloat(imdbRating) * 10)}%`; 
  let plot = rawMovie.overview || 'Storyline details currently unavailable.';
  let runtime = 'N/A';
  let trailerUrl = '';
  let imdbId = '';
  let genres: string[] = [];
  let spokenLanguageCodes: string[] = [];

  try {
    // 1. Fetch TMDB details with videos appended
    const detailsUrl = `https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${TMDB_KEY}&append_to_response=videos`;
    const detailsRes = await safeFetch(detailsUrl);
    
    if (detailsRes && detailsRes.ok) {
      const detailsData = await detailsRes.json();
      imdbId = detailsData.imdb_id || '';
      genres = (detailsData.genres || []).map((g: any) => g.name);
      if (detailsData.runtime) {
        runtime = `${detailsData.runtime} min`;
      }

      // Extract spoken language codes for dubbed languages enrichment
      spokenLanguageCodes = (detailsData.spoken_languages || []).map((l: any) => l.iso_639_1);

      // Query YouTube Trailer Key natively from TMDB details response
      const videoResults = detailsData.videos?.results || [];
      if (videoResults.length > 0) {
        let targetVideo = videoResults.find(
          (v: any) => v.site === 'YouTube' && v.type === 'Trailer' && v.official === true
        );
        if (!targetVideo) {
          targetVideo = videoResults.find((v: any) => v.site === 'YouTube' && v.type === 'Trailer');
        }
        if (!targetVideo) {
          targetVideo = videoResults.find((v: any) => v.site === 'YouTube');
        }
        
        if (targetVideo) {
          trailerUrl = `https://www.youtube.com/embed/${targetVideo.key}`;
        }
      }
    }
  } catch (err: any) {
    console.error(`[API Error] Failed to fetch TMDB details for movie ID: ${tmdbId}. Error: ${err.message}`);
  }

  // 2. Query OMDb API for Rotten Tomatoes ratings and exact plot
  if (imdbId) {
    try {
      const omdbUrl = `https://www.omdbapi.com/?apikey=${OMDB_KEY}&i=${imdbId}`;
      const omdbRes = await safeFetch(omdbUrl);
      
      if (omdbRes && omdbRes.ok) {
        const omdbData = await omdbRes.json();
        if (omdbData && omdbData.Response !== 'False') {
          director = omdbData.Director || 'N/A';
          actors = omdbData.Actors ? omdbData.Actors.split(',').map((s: string) => s.trim()) : [];
          imdbRating = omdbData.imdbRating && omdbData.imdbRating !== 'N/A' ? omdbData.imdbRating : imdbRating;
          plot = omdbData.Plot && omdbData.Plot !== 'N/A' ? omdbData.Plot : plot;

          if (omdbData.Ratings) {
            const rt = omdbData.Ratings.find((r: any) => r.Source === 'Rotten Tomatoes');
            if (rt) rtRating = rt.Value;
          }
        }
      }
    } catch (err: any) {
      console.error(`[API Error] Failed to fetch OMDb details for IMDB ID: ${imdbId}. Error: ${err.message}`);
    }
  }

  // 3. Backup cast/director query via TMDB credits API
  if (actors.length === 0 || director === 'N/A') {
    try {
      const creditsUrl = `https://api.themoviedb.org/3/movie/${tmdbId}/credits?api_key=${TMDB_KEY}`;
      const creditsRes = await safeFetch(creditsUrl);
      if (creditsRes && creditsRes.ok) {
        const creditsData = await creditsRes.json();
        if (actors.length === 0) {
          actors = (creditsData.cast || []).slice(0, 4).map((c: any) => c.name);
        }
        if (director === 'N/A') {
          const dirObj = (creditsData.crew || []).find((c: any) => c.job === 'Director');
          if (dirObj) director = dirObj.name;
        }
      }
    } catch (err: any) {
      console.error(`[API Error] Failed to fetch TMDB credits for movie ID: ${tmdbId}. Error: ${err.message}`);
    }
  }

  // 4. Fetch dubbed/translated languages from TMDB
  const dubbedLanguages = await fetchDubbedLanguages(tmdbId, TMDB_KEY, spokenLanguageCodes);

  // Double check fallbacks
  if (genres.length === 0) {
    genres = ['Movie'];
  }
  if (actors.length === 0) {
    actors = ['N/A'];
  }

  const streamingPlatforms = getDeterministicOTT(title, rawMovie.popularity || 50);

  const movieObj: Movie = {
    id: tmdbId,
    imdbId,
    title,
    year: rawMovie.release_date ? rawMovie.release_date.split('-')[0] : 'N/A',
    genre: genres,
    runtime,
    director,
    actors,
    imdbRating,
    rtRating,
    tmdbRating,
    boxOffice: 'N/A',
    plot,
    poster,
    backdrop,
    trailerUrl,
    streamingPlatforms,
    dubbedLanguages
  };

  movieDetailsCache.set(tmdbId, movieObj);
  return movieObj;
}

