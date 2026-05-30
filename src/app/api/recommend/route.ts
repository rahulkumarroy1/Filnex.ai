import { NextResponse } from 'next/server';
import { Movie } from '@/types';
import { 
  movieDetailsCache, 
  safeFetch, 
  getDeterministicOTT, 
  enrichMovie 
} from '@/lib/movieEnrichment';

// Force Next.js to run this endpoint fully dynamically, bypassing static compilation cache
export const dynamic = 'force-dynamic';

// Genre mappings to TMDB numeric category codes
const GENRE_MAPPING: Record<string, number> = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  drama: 18,
  family: 10751,
  fantasy: 14,
  horror: 27,
  mystery: 9648,
  romance: 10749,
  'sci-fi': 878,
  thriller: 53,
  war: 10752,
  biography: 18,
};

const DEFAULT_TMDB_KEY = "3fd2be6f0c70a2a598f084ddfb75487c";
const DEFAULT_OMDB_KEY = "trilogy";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const genre = (searchParams.get('genre') || 'action').toLowerCase();
    const search = searchParams.get('search') || '';
    const exclude = searchParams.get('exclude') || '';

    // Create Set of excluded IDs
    const excludeSet = new Set<string>(exclude.split(',').filter(Boolean));

    // Resolve API Keys
    const TMDB_KEY = process.env.TMDB_API_KEY || DEFAULT_TMDB_KEY;
    const OMDB_KEY = process.env.OMDB_API_KEY || DEFAULT_OMDB_KEY;

    // Detailed diagnostic logging for API key loading status
    console.log(`[Filnex Diagnostics] recommend API: Exclude list has ${excludeSet.size} entries.`);

    let rawMoviesPool: any[] = [];
    const pagesToFetch = search ? 5 : 30; // Search has fewer pages; discover fetches 30 pages (600 candidate movies)
    const promises: Promise<Response | null>[] = [];

    if (search) {
      console.log(`[Filnex Info] Dispatching ${pagesToFetch} parallel search requests for: "${search}"`);
      for (let p = 1; p <= pagesToFetch; p++) {
        const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(search)}&include_adult=false&page=${p}`;
        promises.push(safeFetch(searchUrl));
      }
    } else {
      const genreId = GENRE_MAPPING[genre] || 28;
      console.log(`[Filnex Info] Dispatching ${pagesToFetch} parallel discover requests for genre: "${genre}" (Genre ID: ${genreId})`);
      for (let p = 1; p <= pagesToFetch; p++) {
        const discoverUrl = `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_KEY}&with_genres=${genreId}&sort_by=popularity.desc&vote_count.gte=100&page=${p}&include_adult=false`;
        promises.push(safeFetch(discoverUrl));
      }
    }

    const responses = await Promise.all(promises);
    for (const res of responses) {
      if (res && res.ok) {
        try {
          const data = await res.json();
          if (data.results && data.results.length > 0) {
            rawMoviesPool.push(...data.results);
          }
        } catch (_) {}
      }
    }

    // Filter unique candidates and exclude already shown movies in this session
    const candidatePool: any[] = [];
    const seenIds = new Set<string>();

    for (const rawMovie of rawMoviesPool) {
      const idStr = rawMovie.id.toString();
      if (!excludeSet.has(idStr) && !seenIds.has(idStr)) {
        seenIds.add(idStr);
        candidatePool.push(rawMovie);
      }
    }

    // Fallback if TMDB returned empty or was offline
    if (candidatePool.length === 0) {
      console.log(`[Filnex Warning] Candidate pool empty. Dispatching global popular discover fallbacks.`);
      const fallbackPromises: Promise<Response | null>[] = [];
      for (let p = 1; p <= 5; p++) {
        const fallbackUrl = `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_KEY}&sort_by=vote_average.desc&vote_count.gte=2000&page=${p}&include_adult=false`;
        fallbackPromises.push(safeFetch(fallbackUrl));
      }
      const fallbackResponses = await Promise.all(fallbackPromises);
      for (const res of fallbackResponses) {
        if (res && res.ok) {
          try {
            const data = await res.json();
            if (data.results) {
              for (const r of data.results) {
                const idStr = r.id.toString();
                if (!excludeSet.has(idStr) && !seenIds.has(idStr)) {
                  seenIds.add(idStr);
                  candidatePool.push(r);
                }
              }
            }
          } catch (_) {}
        }
      }
    }

    // If candidate size remains zero, return a descriptive JSON payload instead of crashing the route
    if (candidatePool.length === 0) {
      console.error(`[Filnex Critical] Unable to retrieve any candidate movies from TMDB API.`);
      return NextResponse.json({
        error: "CONNECTION_FAILED",
        message: "Network Error: Filnex is unable to reach TMDB API servers. Please check your internet connection and try again."
      }, { status: 503 });
    }

    // Slice to a massive discover pool (up to 550 unique movies in a single session discover)
    const selectedPool = candidatePool.slice(0, 550);
    const enrichedMovies: Movie[] = [];
    const enrichmentPromises: Promise<Movie>[] = [];

    // Parallel enrichment for the first 4 movies (Featured + 3 cards in batch 0)
    const enrichLimit = Math.min(selectedPool.length, 4);
    for (let i = 0; i < enrichLimit; i++) {
      enrichmentPromises.push(enrichMovie(selectedPool[i], TMDB_KEY, OMDB_KEY));
    }

    const initialEnriched = await Promise.all(enrichmentPromises);
    enrichedMovies.push(...initialEnriched);

    // Map remaining 500+ candidates instantly as basic Movie structures to avoid rate-limiting/timeouts
    for (let i = 4; i < selectedPool.length; i++) {
      const rawMovie = selectedPool[i];
      const tmdbId = rawMovie.id.toString();

      // Check Cache in-case we already enriched this movie ID previously
      if (movieDetailsCache.has(tmdbId)) {
        enrichedMovies.push(movieDetailsCache.get(tmdbId)!);
        continue;
      }

      const tmdbRating = (rawMovie.vote_average || 0.0).toFixed(1);
      const title = rawMovie.title || 'Untitled';
      
      const poster = rawMovie.poster_path 
        ? `https://image.tmdb.org/t/p/w500${rawMovie.poster_path}` 
        : 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=500&q=80';
      
      const backdrop = rawMovie.backdrop_path 
        ? `https://image.tmdb.org/t/p/original${rawMovie.backdrop_path}` 
        : 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1200&q=80';
        
      const year = rawMovie.release_date ? rawMovie.release_date.split('-')[0] : 'N/A';
      
      // Basic genre conversion mapper from TMDB codes
      const TMDB_GENRES: Record<number, string> = {
        28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
        99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
        27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
        10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western'
      };

      const genres = (rawMovie.genre_ids || [])
        .map((gid: number) => TMDB_GENRES[gid])
        .filter(Boolean);

      if (genres.length === 0) {
        genres.push('Movie');
      }

      const streamingPlatforms = getDeterministicOTT(title, rawMovie.popularity || 50);

      const basicMovie: Movie = {
        id: tmdbId,
        title,
        year,
        genre: genres,
        runtime: 'N/A', // loaded lazily on demand
        director: 'N/A', // loaded lazily on demand
        actors: [], // loaded lazily on demand
        imdbRating: tmdbRating,
        rtRating: `${Math.round(parseFloat(tmdbRating) * 10)}%`,
        tmdbRating,
        boxOffice: 'N/A',
        plot: rawMovie.overview || 'Storyline details currently unavailable.',
        poster,
        backdrop,
        trailerUrl: '', // loaded lazily on demand
        streamingPlatforms
      };

      enrichedMovies.push(basicMovie);
    }

    console.log(`[Filnex Success] Loaded ${enrichedMovies.length} movies (First 4 fully enriched).`);
    return NextResponse.json({ movies: enrichedMovies });
  } catch (err: any) {
    console.error("[Filnex Route Crash]", err);
    return NextResponse.json({ 
      error: "INTERNAL_SERVER_ERROR", 
      message: "Internal Server Error: An unexpected exception occurred inside the recommendation engine." 
    }, { status: 500 });
  }
}
