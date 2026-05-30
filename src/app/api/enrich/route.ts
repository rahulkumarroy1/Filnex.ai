import { NextResponse } from 'next/server';
import { movieDetailsCache, enrichMovie, safeFetch } from '@/lib/movieEnrichment';

export const dynamic = 'force-dynamic';

const DEFAULT_TMDB_KEY = "3fd2be6f0c70a2a598f084ddfb75487c";
const DEFAULT_OMDB_KEY = "trilogy";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ 
        error: 'MISSING_ID', 
        message: 'Movie ID is required for enrichment.' 
      }, { status: 400 });
    }

    // Direct cache bypass check
    if (movieDetailsCache.has(id)) {
      console.log(`[Filnex API Cache] On-demand detail hit for ID: ${id}`);
      return NextResponse.json(movieDetailsCache.get(id));
    }

    // Resolve API Credentials
    const TMDB_KEY = process.env.TMDB_API_KEY || DEFAULT_TMDB_KEY;
    const OMDB_KEY = process.env.OMDB_API_KEY || DEFAULT_OMDB_KEY;

    // Fetch movie basic info from TMDB to feed to the enrichment pipeline
    const tmdbUrl = `https://api.themoviedb.org/3/movie/${id}?api_key=${TMDB_KEY}`;
    const res = await safeFetch(tmdbUrl);
    
    if (!res || !res.ok) {
      console.error(`[API Error] On-demand details fetch failed from TMDB for ID: ${id}`);
      return NextResponse.json({ 
        error: 'TMDB_FETCH_FAILED', 
        message: `Unable to retrieve basic details from TMDB for movie ID: ${id}` 
      }, { status: res ? res.status : 503 });
    }

    const rawMovie = await res.json();
    const enriched = await enrichMovie(rawMovie, TMDB_KEY, OMDB_KEY);

    return NextResponse.json(enriched);
  } catch (err: any) {
    console.error(`[Filnex Enrich API Crash]`, err);
    return NextResponse.json({ 
      error: 'INTERNAL_SERVER_ERROR', 
      message: err.message || 'An unexpected server exception occurred.' 
    }, { status: 500 });
  }
}
