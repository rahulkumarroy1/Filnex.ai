import { NextResponse } from 'next/server';
import { safeFetch } from '@/lib/movieEnrichment';

export const dynamic = 'force-dynamic';

const DEFAULT_TMDB_KEY = '3fd2be6f0c70a2a598f084ddfb75487c';

// TMDB genre ID to name mapping
const TMDB_GENRES: Record<number, string> = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
  27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
  10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western'
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query') || '';

    if (query.length < 2) {
      return NextResponse.json(
        { error: 'QUERY_TOO_SHORT', message: 'Search query must be at least 2 characters.' },
        { status: 400 }
      );
    }

    const TMDB_KEY = process.env.TMDB_API_KEY || DEFAULT_TMDB_KEY;
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(query)}&include_adult=false&page=1`;

    const res = await safeFetch(url);
    if (!res || !res.ok) {
      return NextResponse.json(
        { error: 'TMDB_SEARCH_FAILED', message: 'Failed to search TMDB.' },
        { status: 503 }
      );
    }

    const data = await res.json();
    const results = (data.results || []).slice(0, 8).map((movie: any) => ({
      id: movie.id.toString(),
      title: movie.title || 'Untitled',
      year: movie.release_date ? movie.release_date.split('-')[0] : 'N/A',
      poster: movie.poster_path
        ? `https://image.tmdb.org/t/p/w92${movie.poster_path}`
        : '',
      genres: (movie.genre_ids || []).map((gid: number) => TMDB_GENRES[gid]).filter(Boolean).slice(0, 3),
    }));

    return NextResponse.json(results);
  } catch (err: any) {
    console.error('[Filnex Search API Error]', err);
    return NextResponse.json(
      { error: 'INTERNAL_SERVER_ERROR', message: err.message || 'Search failed.' },
      { status: 500 }
    );
  }
}
