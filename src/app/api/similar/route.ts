import { NextResponse } from 'next/server';
import { Movie } from '@/types';
import {
  movieDetailsCache,
  safeFetch,
  getDeterministicOTT,
  enrichMovie
} from '@/lib/movieEnrichment';

export const dynamic = 'force-dynamic';

const DEFAULT_TMDB_KEY = '3fd2be6f0c70a2a598f084ddfb75487c';
const DEFAULT_OMDB_KEY = 'trilogy';

const TMDB_GENRES: Record<number, string> = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
  27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
  10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western'
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const movieId = searchParams.get('id');
    const page = parseInt(searchParams.get('page') || '1', 10);
    const exclude = searchParams.get('exclude') || '';

    if (!movieId) {
      return NextResponse.json(
        { error: 'MISSING_ID', message: 'Movie ID is required.' },
        { status: 400 }
      );
    }

    const TMDB_KEY = process.env.TMDB_API_KEY || DEFAULT_TMDB_KEY;
    const OMDB_KEY = process.env.OMDB_API_KEY || DEFAULT_OMDB_KEY;
    const excludeSet = new Set<string>(exclude.split(',').filter(Boolean));

    // Fetch source movie details for banner/chip data
    let sourceMovie = { id: movieId, title: 'Unknown', year: 'N/A', poster: '', genres: [] as string[] };
    try {
      const detailUrl = `https://api.themoviedb.org/3/movie/${movieId}?api_key=${TMDB_KEY}`;
      const detailRes = await safeFetch(detailUrl);
      if (detailRes && detailRes.ok) {
        const d = await detailRes.json();
        sourceMovie = {
          id: movieId,
          title: d.title || 'Unknown',
          year: d.release_date ? d.release_date.split('-')[0] : 'N/A',
          poster: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : '',
          genres: (d.genres || []).map((g: any) => g.name),
        };
      }
    } catch {}

    // Fetch recommendations (primary)
    const rawPool: any[] = [];
    const recUrl = `https://api.themoviedb.org/3/movie/${movieId}/recommendations?api_key=${TMDB_KEY}&page=${page}`;
    const recRes = await safeFetch(recUrl);
    if (recRes && recRes.ok) {
      const recData = await recRes.json();
      if (recData.results) rawPool.push(...recData.results);
    }

    // Fallback to similar if insufficient results
    if (rawPool.length < 4) {
      const simUrl = `https://api.themoviedb.org/3/movie/${movieId}/similar?api_key=${TMDB_KEY}&page=${page}`;
      const simRes = await safeFetch(simUrl);
      if (simRes && simRes.ok) {
        const simData = await simRes.json();
        if (simData.results) rawPool.push(...simData.results);
      }
    }

    // Deduplicate and exclude
    const candidatePool: any[] = [];
    const seenIds = new Set<string>();
    for (const raw of rawPool) {
      const idStr = raw.id.toString();
      if (!excludeSet.has(idStr) && !seenIds.has(idStr) && idStr !== movieId) {
        seenIds.add(idStr);
        candidatePool.push(raw);
      }
    }

    // Enrich first 4 fully, rest as basic Movie structures
    const enrichedMovies: Movie[] = [];
    const enrichLimit = Math.min(candidatePool.length, 4);
    const enrichPromises: Promise<Movie>[] = [];

    for (let i = 0; i < enrichLimit; i++) {
      enrichPromises.push(enrichMovie(candidatePool[i], TMDB_KEY, OMDB_KEY));
    }
    const initialEnriched = await Promise.all(enrichPromises);
    enrichedMovies.push(...initialEnriched);

    for (let i = 4; i < candidatePool.length; i++) {
      const rawMovie = candidatePool[i];
      const tmdbId = rawMovie.id.toString();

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
      const genres = (rawMovie.genre_ids || []).map((gid: number) => TMDB_GENRES[gid]).filter(Boolean);
      if (genres.length === 0) genres.push('Movie');
      const streamingPlatforms = getDeterministicOTT(title, rawMovie.popularity || 50);

      enrichedMovies.push({
        id: tmdbId,
        title,
        year,
        genre: genres,
        runtime: 'N/A',
        director: 'N/A',
        actors: [],
        imdbRating: tmdbRating,
        rtRating: `${Math.round(parseFloat(tmdbRating) * 10)}%`,
        tmdbRating,
        boxOffice: 'N/A',
        plot: rawMovie.overview || 'Storyline details currently unavailable.',
        poster,
        backdrop,
        trailerUrl: '',
        streamingPlatforms
      });
    }

    console.log(`[Filnex Similar API] Loaded ${enrichedMovies.length} similar movies for ID: ${movieId} (page ${page})`);

    return NextResponse.json({
      movies: enrichedMovies,
      sourceMovie
    });
  } catch (err: any) {
    console.error('[Filnex Similar API Error]', err);
    return NextResponse.json(
      { error: 'INTERNAL_SERVER_ERROR', message: err.message || 'Failed to fetch similar movies.' },
      { status: 500 }
    );
  }
}
