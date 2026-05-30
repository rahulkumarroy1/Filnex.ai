'use strict';

'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Search, 
  Star, 
  Play, 
  Calendar, 
  Clock, 
  Tv, 
  User, 
  RefreshCw, 
  Flame, 
  ChevronRight, 
  Sparkles,
  ChevronLeft,
  Volume2,
  Film,
  RotateCcw,
  Mic,
  X,
  Loader2
} from 'lucide-react';
import { Movie, RecommendationResponse, SearchSuggestion, SelectedMovie, DiscoveryCacheEntry } from '@/types';

// The genres supported by our app
const GENRES = [
  'Action', 'Adventure', 'Sci-Fi', 'Thriller', 'Crime', 
  'Comedy', 'Horror', 'Mystery', 'Romance', 'Fantasy', 
  'Animation', 'Family', 'Drama', 'War', 'Biography'
];

// SVG Logo matching the branding guidelines exactly
const FilnexLogo = () => (
  <div className="flex items-center gap-3.5 select-none">
    <img 
      src="/filnex-logo.png" 
      alt="Filnex Logo" 
      className="h-[36px] md:h-[44px] w-auto object-contain flex-shrink-0"
    />
    <div className="flex flex-col">
      <div className="text-3xl font-black tracking-tight leading-none text-slate-100">
        Fil<span className="bg-gradient-to-r from-orange-500 via-orange-600 to-red-500 bg-clip-text text-transparent">nex</span>
      </div>
      <div className="flex items-center gap-1.5 mt-1">
        <span className="h-[1px] w-2 bg-orange-500/50" />
        <span className="text-[8px] uppercase tracking-[0.18em] text-slate-400 font-bold whitespace-nowrap">
          Find Your Next Movie
        </span>
        <span className="h-[1px] w-2 bg-orange-500/50" />
      </div>
    </div>
  </div>
);

// Fallback Poster component which automatically handles load failures and missing artwork
const MoviePoster = ({ src, alt, className }: { src: string; alt: string; className?: string }) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError || !src || src.includes('null') || src.includes('placeholder')) {
    return (
      <div className={`flex flex-col items-center justify-center bg-gradient-to-br from-zinc-950 to-zinc-900 border border-orange-500/10 text-center p-4 ${className || 'w-full h-full'}`}>
        <Film className="w-12 h-12 text-orange-500/40 mb-3 animate-pulse" />
        <span className="text-xs font-black uppercase text-slate-200 tracking-wider line-clamp-2 px-2 max-w-full">
          {alt}
        </span>
        <span className="text-[8px] uppercase tracking-widest text-orange-500/80 font-bold mt-2 bg-orange-500/5 px-2 py-0.5 rounded border border-orange-500/10">
          No Poster
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setHasError(true)}
      loading="lazy"
    />
  );
};

// Image-based OTT Platform Logos — loads official brand SVG/PNG assets from /public/logos/
const PLATFORM_LOGO_MAP: Record<string, string> = {
  'netflix': '/logos/netflix.svg.svg',
  'prime video': '/logos/prime-video.svg.svg',
  'disney+': '/logos/disney-plus.svg.svg',
  'apple tv+': '/logos/apple-tv.svg.png',
  'max': '/logos/max.svg.png',
  'jiohotstar': '/logos/jiohotstar.svg.png',
  'zee5': '/logos/zee5.svg.png',
};

const getPlatformLogoSrc = (name: string): string | null => {
  const norm = name.toLowerCase();
  for (const [key, src] of Object.entries(PLATFORM_LOGO_MAP)) {
    if (norm.includes(key)) return src;
  }
  return null;
};

const PlatformLogo = ({ name }: { name: string }) => {
  const src = getPlatformLogoSrc(name);

  if (!src) {
    // Fallback icon for unknown platforms
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-orange-500 flex-shrink-0">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 14h-2v-2h2v2zm0-4h-2V7h2v5z" />
      </svg>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} logo`}
      className="h-6 w-auto max-w-[80px] object-contain flex-shrink-0"
      loading="lazy"
      draggable={false}
    />
  );
};

// Premium OTT platform cards with brand-colored glow effects — logo only, no text
const PlatformBadge = ({ platform }: { platform: string }) => {
  const getColors = (p: string) => {
    switch (p.toLowerCase()) {
      case 'netflix': return 'bg-red-950/40 border-red-500/20 hover:border-red-500/60 shadow-[0_4px_12px_rgba(229,9,20,0.06)] hover:shadow-red-500/10';
      case 'prime video': return 'bg-sky-950/40 border-sky-500/20 hover:border-sky-500/60 shadow-[0_4px_12px_rgba(0,168,225,0.06)] hover:shadow-sky-500/10';
      case 'disney+': return 'bg-blue-950/40 border-blue-500/20 hover:border-blue-500/60 shadow-[0_4px_12px_rgba(0,99,229,0.06)] hover:shadow-blue-500/10';
      case 'apple tv+': return 'bg-zinc-900/60 border-zinc-700/30 hover:border-zinc-500 shadow-[0_4px_12px_rgba(255,255,255,0.03)] hover:shadow-zinc-500/10';
      case 'max': return 'bg-indigo-950/40 border-indigo-500/20 hover:border-indigo-500/60 shadow-[0_4px_12px_rgba(28,65,253,0.06)] hover:shadow-indigo-500/10';
      case 'jiohotstar': return 'bg-emerald-950/40 border-emerald-500/20 hover:border-emerald-500/60 shadow-[0_4px_12px_rgba(34,197,94,0.06)] hover:shadow-emerald-500/10';
      case 'zee5': return 'bg-pink-950/40 border-pink-500/20 hover:border-pink-500/60 shadow-[0_4px_12px_rgba(219,39,119,0.06)] hover:shadow-pink-500/10';
      default: return 'bg-slate-900/50 border-slate-700/30 hover:border-slate-500 hover:shadow-slate-500/10';
    }
  };

  return (
    <div className={`flex items-center justify-center px-5 py-3 rounded-xl border backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md cursor-pointer select-none ${getColors(platform)}`}>
      <PlatformLogo name={platform} />
    </div>
  );
};

// Premium dubbed languages badge with hover tooltip
const DubbedLanguagesBadge = ({ languages }: { languages: string[] }) => {
  const [showTooltip, setShowTooltip] = useState(false);

  if (!languages || languages.length === 0) return null;

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      onClick={() => setShowTooltip(prev => !prev)}
    >
      <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-950/40 border border-violet-500/20 hover:border-violet-500/50 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:shadow-violet-500/10 cursor-pointer select-none">
        <Mic className="w-4 h-4 text-violet-400 flex-shrink-0" />
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-violet-300">Available in {languages.length} Languages</span>
      </div>

      {/* Tooltip */}
      {showTooltip && (
        <div className="absolute left-0 bottom-full mb-2.5 z-50 w-64 max-h-60 overflow-y-auto rounded-xl bg-[#0c0c10] border border-violet-500/20 shadow-2xl shadow-violet-500/10 backdrop-blur-xl p-4 custom-scroll animate-fade-in">
          <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-2.5">
            <Mic className="w-4 h-4 text-violet-400" />
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-violet-300">Dubbed Languages</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {languages.map((lang) => (
              <span
                key={lang}
                className="text-[10px] font-bold text-slate-200 bg-violet-500/10 border border-violet-500/15 px-2.5 py-1 rounded-lg hover:bg-violet-500/20 hover:border-violet-500/30 transition-colors"
              >
                {lang}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default function FilnexHome() {
  const [selectedGenre, setSelectedGenre] = useState<string>('Action');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeSearch, setActiveSearch] = useState<string>('');
  
  // Single source of truth recommendation state (initially loaded with 500+ basic items!)
  const [recommendations, setRecommendations] = useState<Movie[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [isPlayingTrailer, setIsPlayingTrailer] = useState<boolean>(false);
  
  // Strict session-wide duplicate exclusion state
  const [shownMovieIds, setShownMovieIds] = useState<string[]>([]);
  
  const [loading, setLoading] = useState<boolean>(true);
  const [suggestLoading, setSuggestLoading] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);

  // Search suggestions state
  const [searchSuggestions, setSearchSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [suggestionIdx, setSuggestionIdx] = useState<number>(-1);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);

  // Similar movie mode state
  const [selectedMovie, setSelectedMovie] = useState<SelectedMovie | null>(null);
  const [similarMode, setSimilarMode] = useState<boolean>(false);
  const [similarPage, setSimilarPage] = useState<number>(1);
  const [loadMoreLoading, setLoadMoreLoading] = useState<boolean>(false);
  const [hasMoreSimilar, setHasMoreSimilar] = useState<boolean>(true);
  const [discoveryLoading, setDiscoveryLoading] = useState<boolean>(false);

  // Recent searches (loaded from localStorage on mount)
  const [recentSearches, setRecentSearches] = useState<SelectedMovie[]>([]);

  // Source movie genres for "Because you liked" context
  const [sourceGenres, setSourceGenres] = useState<string[]>([]);
  
  // Refs
  const trailerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const enrichingIdsRef = useRef<Set<string>>(new Set());
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const similarCacheRef = useRef<Map<string, DiscoveryCacheEntry>>(new Map());

  // Reset trailer playback whenever the featured movie, selected genre, or active search changes
  useEffect(() => {
    setIsPlayingTrailer(false);
  }, [activeIdx, selectedGenre, activeSearch]);

  // Client-Side Dynamic Enrichment & Background Prefetching Engine
  useEffect(() => {
    if (recommendations.length === 0) return;

    // 1. Identify which movies in the active block of 4 need enrichment
    const batchStart = Math.floor(activeIdx / 4) * 4;
    const activeBatchIndices: number[] = [];
    for (let i = batchStart; i < batchStart + 4; i++) {
      if (i < recommendations.length) {
        activeBatchIndices.push(i);
      }
    }

    // 2. Dynamic Prefetching: Identify movies in the NEXT block of 4
    const nextBatchStart = batchStart + 4;
    const prefetchIndices: number[] = [];
    for (let i = nextBatchStart; i < nextBatchStart + 4; i++) {
      if (i < recommendations.length) {
        prefetchIndices.push(i);
      }
    }

    // Helper to request enrichment for a specific index
    const triggerEnrichment = async (idx: number) => {
      const movie = recommendations[idx];
      if (!movie || (movie.actors && movie.actors.length > 0 && movie.director !== 'N/A')) {
        return; // Already enriched
      }

      if (enrichingIdsRef.current.has(movie.id)) {
        return; // Already active in-progress
      }

      enrichingIdsRef.current.add(movie.id);

      try {
        const res = await fetch(`/api/enrich?id=${movie.id}`);
        if (res.ok) {
          const enrichedMovie = await res.json();
          setRecommendations(prev => {
            // Confirm the movie ID matches at the exact index to avoid race conditions
            if (prev[idx] && prev[idx].id === movie.id) {
              const updated = [...prev];
              updated[idx] = enrichedMovie;
              return updated;
            }
            return prev;
          });
        }
      } catch (err) {
        console.error(`[Filnex client] Background enrichment failed for ID: ${movie.id}`, err);
      } finally {
        enrichingIdsRef.current.delete(movie.id);
      }
    };

    // Enrich the active batch immediately (top priority)
    activeBatchIndices.forEach(idx => triggerEnrichment(idx));

    // Prefetch the NEXT batch with a 700ms delay to keep the main transitions perfectly buttery
    const prefetchTimer = setTimeout(() => {
      prefetchIndices.forEach(idx => triggerEnrichment(idx));
    }, 700);

    return () => clearTimeout(prefetchTimer);
  }, [activeIdx, recommendations.length]);

  // Fetch initial pool of 500+ recommendations passing exclude parameters
  const fetchRecommendations = async (
    genreStr: string, 
    searchStr: string, 
    pageNum: number, 
    isSuggestNext: boolean = false,
    currentExcludeList: string[] = shownMovieIds
  ) => {
    try {
      if (isSuggestNext) {
        setSuggestLoading(true);
      } else {
        setLoading(true);
      }
      setError(null);
      setIsPlayingTrailer(false);

      const params = new URLSearchParams();
      if (searchStr) {
        params.append('search', searchStr);
      } else {
        params.append('genre', genreStr);
      }

      // Concurrently query TMDB exclusions to stop repeats
      if (currentExcludeList.length > 0) {
        params.append('exclude', currentExcludeList.join(','));
      }

      const url = `/api/recommend?${params.toString()}`;
      
      console.log(`[Filnex Client Log] Selected Genre: ${genreStr}`);
      console.log(`[Filnex Client Log] API Request URL: ${url}`);

      const res = await fetch(url);
      if (!res.ok) {
        let errorMsg = 'Failed to retrieve cinematic suggestions.';
        try {
          const errData = await res.json();
          if (errData && errData.message) {
            errorMsg = errData.message;
          }
        } catch (_) {}
        throw new Error(errorMsg);
      }
      
      const data = await res.json();
      const newPool: Movie[] = data.movies || [];
      
      if (newPool.length > 0) {
        console.log(`[Filnex Client Log] Received massive pool of ${newPool.length} candidate movies!`);
        
        if (isSuggestNext) {
          // Append in-case we trigger manual pagination
          const nextIdx = recommendations.length;
          setRecommendations(prev => [...prev, ...newPool]);
          setActiveIdx(nextIdx);
        } else {
          // Overwrite with the fresh 500+ movie pool
          setRecommendations(newPool);
          setActiveIdx(0);
        }
        
        // Block duplicate selection session-wide
        const newIds = newPool.map(m => m.id);
        setShownMovieIds(prev => Array.from(new Set([...prev, ...newIds])));
      } else {
        throw new Error('No suggestions found.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
      setSuggestLoading(false);
    }
  };

  // Trigger discovery on category switch
  useEffect(() => {
    fetchRecommendations(selectedGenre, activeSearch, 1, false);
    setPage(1);
  }, [selectedGenre, activeSearch]);

  // Derived states
  const featuredMovie = recommendations[activeIdx] || null;
  const isEnriched = featuredMovie && featuredMovie.director && featuredMovie.director !== 'N/A';

  // Group recommendation cards in blocks of 4 (Batch 0, Batch 1, etc.)
  const batchIdx = Math.floor(activeIdx / 4);
  const similarRecommendations = recommendations
    .slice(batchIdx * 4, batchIdx * 4 + 4)
    .filter((_, idx) => (batchIdx * 4 + idx) !== activeIdx);

  // Cycle navigation: Forward
  const handleCycleNext = () => {
    if (recommendations.length === 0) return;
    setIsPlayingTrailer(false);
    setActiveIdx((prev) => (prev + 1) % recommendations.length);
  };

  // Cycle navigation: Backward
  const handleCyclePrev = () => {
    if (recommendations.length === 0) return;
    setIsPlayingTrailer(false);
    setActiveIdx((prev) => (prev - 1 + recommendations.length) % recommendations.length);
  };

  // Handle Suggest Next Movies instantly without querying network thanks to the 500+ pool!
  const handleSuggestNext = () => {
    if (recommendations.length === 0) return;
    
    const currentBlock = Math.floor(activeIdx / 4);
    const nextBlock = currentBlock + 1;
    const nextIdx = nextBlock * 4;
    
    if (nextIdx < recommendations.length) {
      setActiveIdx(nextIdx);
      setPage(nextBlock + 1);
    } else {
      // Wrap back to beginning
      setActiveIdx(0);
      setPage(1);
    }
  };

  // Card select handlers — infinite discovery chain in similar mode
  const handleSelectRecommendation = (movie: Movie) => {
    if (similarMode) {
      // Infinite chain: clicked movie becomes new source
      startDiscovery({
        id: movie.id,
        title: movie.title,
        year: movie.year,
        poster: movie.poster
      });
    } else {
      // Normal behavior: focus the card in the carousel
      setIsPlayingTrailer(false);
      const targetIdx = recommendations.findIndex(m => m.id === movie.id);
      if (targetIdx !== -1) {
        setActiveIdx(targetIdx);
      }
    }
  };

  // Handle Search form submit (legacy genre-based)
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // If there's a highlighted suggestion, select it
    if (suggestionIdx >= 0 && searchSuggestions[suggestionIdx]) {
      const s = searchSuggestions[suggestionIdx];
      startDiscovery({ id: s.id, title: s.title, year: s.year, poster: s.poster });
      return;
    }
    if (searchQuery.trim()) {
      setActiveSearch(searchQuery);
      setShowSuggestions(false);
    }
  };

  // Clear search and exit similar mode
  const handleClearSearch = () => {
    setSearchQuery('');
    setActiveSearch('');
    setShowSuggestions(false);
    setSearchSuggestions([]);
    setSuggestionIdx(-1);
    if (searchInputRef.current) {
      searchInputRef.current.value = '';
    }
  };

  // Reset duplicates list
  const handleResetSession = () => {
    setShownMovieIds([]);
    fetchRecommendations(selectedGenre, activeSearch, 1, false, []);
    setPage(1);
  };

  // ---- CORE: Shared startDiscovery function ----
  const startDiscovery = useCallback(async (movie: SelectedMovie) => {
    // 1. Set state
    setSelectedMovie(movie);
    setSimilarMode(true);
    setSimilarPage(1);
    setHasMoreSimilar(true);
    setDiscoveryLoading(true);
    setIsPlayingTrailer(false);
    setError(null);
    setSearchQuery('');
    setShowSuggestions(false);
    setSuggestionIdx(-1);

    // 2. Update URL
    window.history.pushState({ movieId: movie.id }, '', `?movie=${movie.id}`);

    // 3. Update recent searches (prepend, dedupe, cap at 5, persist)
    setRecentSearches(prev => {
      const filtered = prev.filter(m => m.id !== movie.id);
      const updated = [movie, ...filtered].slice(0, 5);
      try { localStorage.setItem('filnex-recent-searches', JSON.stringify(updated)); } catch {}
      return updated;
    });

    // 4. Check cache
    const cached = similarCacheRef.current.get(movie.id);
    if (cached && cached.recommendations.length > 0) {
      setRecommendations(cached.recommendations);
      setActiveIdx(0);
      setSourceGenres(cached.sourceGenres || []);
      setShownMovieIds(prev => Array.from(new Set([...prev, movie.id, ...cached.recommendations.map(m => m.id)])));
      setDiscoveryLoading(false);
      setLoading(false);
      return;
    }

    // 5. Fetch from API
    try {
      const excludeList = [movie.id].join(',');
      const res = await fetch(`/api/similar?id=${movie.id}&page=1&exclude=${excludeList}`);
      if (!res.ok) throw new Error('Failed to fetch similar movies.');
      const data = await res.json();
      const movies: Movie[] = data.movies || [];
      const srcGenres: string[] = data.sourceMovie?.genres || [];
      setSourceGenres(srcGenres);

      // 6. Cache result
      similarCacheRef.current.set(movie.id, {
        movie,
        recommendations: movies,
        timestamp: Date.now(),
        sourceGenres: srcGenres
      });

      // 7. Update recommendation state
      if (movies.length === 0) {
        setError('No similar movies found. Try another movie.');
      }
      setRecommendations(movies);
      setActiveIdx(0);
      setShownMovieIds(prev => Array.from(new Set([...prev, movie.id, ...movies.map(m => m.id)])));
    } catch (err: any) {
      setError(err.message || 'Failed to load similar movies. Please try again.');
    } finally {
      setDiscoveryLoading(false);
      setLoading(false);
    }
  }, []);

  // Exit similar mode and return to genre discovery
  const handleExitSimilarMode = useCallback(() => {
    setSelectedMovie(null);
    setSimilarMode(false);
    setSimilarPage(1);
    setHasMoreSimilar(true);
    setDiscoveryLoading(false);
    setSearchQuery('');
    setActiveSearch('');
    setSourceGenres([]);
    setShowSuggestions(false);
    window.history.pushState({}, '', '/');
    // Re-fetch genre-based recommendations
    fetchRecommendations(selectedGenre, '', 1, false);
  }, [selectedGenre]);

  // Load more similar movies (pagination)
  const handleLoadMoreSimilar = async () => {
    if (!selectedMovie || loadMoreLoading || !hasMoreSimilar) return;
    setLoadMoreLoading(true);

    const nextPage = similarPage + 1;
    const excludeList = [...shownMovieIds, selectedMovie.id].join(',');

    try {
      const res = await fetch(`/api/similar?id=${selectedMovie.id}&page=${nextPage}&exclude=${excludeList}`);
      if (!res.ok) throw new Error('Failed to load more movies.');
      const data = await res.json();
      const newMovies: Movie[] = data.movies || [];

      if (newMovies.length === 0) {
        setHasMoreSimilar(false);
      } else {
        setRecommendations(prev => [...prev, ...newMovies]);
        setShownMovieIds(prev => Array.from(new Set([...prev, ...newMovies.map(m => m.id)])));
        setSimilarPage(nextPage);

        // Update cache entry
        const cached = similarCacheRef.current.get(selectedMovie.id);
        if (cached) {
          cached.recommendations = [...cached.recommendations, ...newMovies];
        }
      }
    } catch {
      setError('Failed to load more movies.');
    } finally {
      setLoadMoreLoading(false);
    }
  };

  // ---- Debounced search input handler ----
  const handleSearchInput = (value: string) => {
    setSearchQuery(value);
    setSuggestionIdx(-1);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    if (value.length === 0) {
      setSearchSuggestions([]);
      setShowSuggestions(true); // show recent searches
      return;
    }

    if (value.length < 2) {
      setSearchSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    debounceTimerRef.current = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(`/api/search?query=${encodeURIComponent(value)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchSuggestions(Array.isArray(data) ? data : []);
          setShowSuggestions(true);
        }
      } catch {
        setSearchSuggestions([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
  };

  // ---- Keyboard navigation for suggestions ----
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const items = searchQuery.length >= 2 ? searchSuggestions : recentSearches;
    if (!showSuggestions || items.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSuggestionIdx(prev => (prev + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSuggestionIdx(prev => (prev - 1 + items.length) % items.length);
    } else if (e.key === 'Enter' && suggestionIdx >= 0) {
      e.preventDefault();
      const item = items[suggestionIdx];
      if (item) {
        startDiscovery({ id: item.id, title: item.title, year: item.year, poster: item.poster });
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setSuggestionIdx(-1);
    }
  };

  // ---- Click-outside handler for suggestions dropdown ----
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node) &&
          searchInputRef.current && !searchInputRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
        setSuggestionIdx(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ---- Load recent searches from localStorage on mount ----
  useEffect(() => {
    try {
      const stored = localStorage.getItem('filnex-recent-searches');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setRecentSearches(parsed.slice(0, 5));
      }
    } catch {}
  }, []);

  // ---- URL state restoration on mount ----
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const movieId = params.get('movie');
    if (movieId) {
      // Check cache first
      const cached = similarCacheRef.current.get(movieId);
      if (cached) {
        startDiscovery(cached.movie);
      } else {
        // Fetch movie details from similar API
        (async () => {
          try {
            const res = await fetch(`/api/similar?id=${movieId}&page=1&exclude=${movieId}`);
            if (res.ok) {
              const data = await res.json();
              const srcMovie: SelectedMovie = {
                id: movieId,
                title: data.sourceMovie?.title || 'Unknown',
                year: data.sourceMovie?.year || 'N/A',
                poster: data.sourceMovie?.poster || ''
              };
              const srcGenres: string[] = data.sourceMovie?.genres || [];
              // Populate cache manually so startDiscovery uses it
              similarCacheRef.current.set(movieId, {
                movie: srcMovie,
                recommendations: data.movies || [],
                timestamp: Date.now(),
                sourceGenres: srcGenres
              });
              setSourceGenres(srcGenres);
              startDiscovery(srcMovie);
            }
          } catch {}
        })();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Browser back/forward handler ----
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const movieId = params.get('movie');
      if (movieId) {
        const cached = similarCacheRef.current.get(movieId);
        if (cached) {
          // Restore from cache without pushing new history entry
          setSelectedMovie(cached.movie);
          setSimilarMode(true);
          setRecommendations(cached.recommendations);
          setActiveIdx(0);
          setDiscoveryLoading(false);
          setLoading(false);
          setSourceGenres(cached.sourceGenres || []);
        } else {
          // Fetch and restore
          (async () => {
            try {
              const res = await fetch(`/api/similar?id=${movieId}&page=1&exclude=${movieId}`);
              if (res.ok) {
                const data = await res.json();
                const srcMovie: SelectedMovie = {
                  id: movieId,
                  title: data.sourceMovie?.title || 'Unknown',
                  year: data.sourceMovie?.year || 'N/A',
                  poster: data.sourceMovie?.poster || ''
                };
                const srcGenres: string[] = data.sourceMovie?.genres || [];
                setSelectedMovie(srcMovie);
                setSimilarMode(true);
                setRecommendations(data.movies || []);
                setActiveIdx(0);
                setSourceGenres(srcGenres);
                setDiscoveryLoading(false);
                setLoading(false);
                similarCacheRef.current.set(movieId, {
                  movie: srcMovie,
                  recommendations: data.movies || [],
                  timestamp: Date.now(),
                  sourceGenres: srcGenres
                });
              }
            } catch {}
          })();
        }
      } else {
        // Exit similar mode (user navigated back to root)
        setSelectedMovie(null);
        setSimilarMode(false);
        setSourceGenres([]);
        fetchRecommendations(selectedGenre, '', 1, false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedGenre]);

  return (
    <main className="relative min-h-screen pb-20 overflow-x-hidden">
      {/* SHIFTING DYNAMIC BACKDROP UNDERLAY */}
      {featuredMovie && (
        <div 
          className="absolute inset-0 z-0 h-[65vh] opacity-20 transition-all duration-1000 bg-cover bg-center pointer-events-none"
          style={{ 
            backgroundImage: `url(${featuredMovie.backdrop})`,
            maskImage: 'linear-gradient(to bottom, black 15%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black 15%, transparent 100%)'
          }}
        />
      )}

      {/* CORE WRAPPER */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        
        {/* HEADER BAR */}
        <header className="flex flex-col sm:flex-row items-center justify-between gap-6 mb-8 border-b border-white/5 pb-6">
          <FilnexLogo />

          {/* DUP EXCLUSION STATS */}
          <div className="flex items-center gap-4 flex-wrap">
            {shownMovieIds.length > 0 && (
              <div className="flex items-center gap-3">
                <span className="text-[10px] uppercase tracking-widest font-extrabold text-orange-500/80 bg-orange-500/5 px-3 py-1.5 rounded-full border border-orange-500/10">
                  {shownMovieIds.length} unique seen
                </span>
                
                <button 
                  onClick={handleResetSession}
                  className="cursor-pointer p-2 rounded-full bg-zinc-950 border border-white/5 hover:border-orange-500/40 text-slate-400 hover:text-white transition-all"
                  title="Reset duplicate session memory"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* DYNAMIC SEARCH BAR */}
            <div className="relative w-full sm:w-72 flex flex-col items-stretch sm:items-end gap-1.5">
              <form onSubmit={handleSearchSubmit} className="relative w-full">
                <div className="relative">
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search for a movie you like..."
                    value={searchQuery}
                    onChange={(e) => handleSearchInput(e.target.value)}
                    onFocus={() => setShowSuggestions(true)}
                    onKeyDown={handleSearchKeyDown}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#09090b]/80 border border-slate-800 text-slate-100 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 transition-all backdrop-blur-md animate-fade-in"
                  />
                  <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                  
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="absolute right-3.5 top-3.5 text-xs text-slate-400 hover:text-white transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Suggestions Dropdown */}
                {showSuggestions && (
                  <div 
                    ref={suggestionsRef}
                    className="absolute right-0 top-full mt-2 w-72 sm:w-80 rounded-2xl search-dropdown border border-white/5 overflow-hidden z-50 p-2 space-y-1"
                  >
                    {searchQuery.length >= 2 ? (
                      searchLoading ? (
                        <div className="flex items-center justify-center p-6 text-xs text-slate-400 gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                          Searching movies...
                        </div>
                      ) : searchSuggestions.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400">
                          No movies found for "{searchQuery}"
                        </div>
                      ) : (
                        searchSuggestions.map((item, idx) => (
                          <div
                            key={item.id}
                            onClick={() => startDiscovery({ id: item.id, title: item.title, year: item.year, poster: item.poster })}
                            className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer suggestion-item ${
                              suggestionIdx === idx ? 'suggestion-item-active' : ''
                            }`}
                          >
                            {item.poster ? (
                              <img src={item.poster} alt={item.title} className="w-8 h-12 object-cover rounded-lg flex-shrink-0" />
                            ) : (
                              <div className="w-8 h-12 bg-zinc-900 rounded-lg flex items-center justify-center flex-shrink-0 border border-white/5">
                                <Film className="w-4 h-4 text-slate-500" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-black text-slate-100 truncate">{item.title}</p>
                              <p className="text-[10px] text-slate-500 font-bold mt-0.5 flex items-center gap-1.5">
                                <span>{item.year}</span>
                                {item.genres.length > 0 && (
                                  <>
                                    <span className="w-1 h-1 bg-slate-700 rounded-full" />
                                    <span className="truncate text-orange-500/80">{item.genres.slice(0, 2).join(', ')}</span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                        ))
                      )
                    ) : (
                      recentSearches.length > 0 ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 px-3 py-1.5 text-[9px] uppercase tracking-widest text-slate-400 font-extrabold border-b border-white/5 pb-2 mb-1">
                            <RotateCcw className="w-3 h-3 text-slate-400 animate-spin-reverse" /> Recent Searches
                          </div>
                          {recentSearches.map((item, idx) => (
                            <div
                              key={item.id}
                              onClick={() => startDiscovery(item)}
                              className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer suggestion-item ${
                                suggestionIdx === idx ? 'suggestion-item-active' : ''
                              }`}
                            >
                              {item.poster ? (
                                <img src={item.poster} alt={item.title} className="w-8 h-12 object-cover rounded-lg flex-shrink-0" />
                              ) : (
                                <div className="w-8 h-12 bg-zinc-900 rounded-lg flex items-center justify-center flex-shrink-0 border border-white/5">
                                  <Film className="w-4 h-4 text-slate-500" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-black text-slate-100 truncate">{item.title}</p>
                                <p className="text-[10px] text-slate-500 font-bold mt-0.5">{item.year}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-400">
                          Search for a movie you like to get started
                        </div>
                      )
                    )}
                  </div>
                )}
              </form>

              {/* Selected Movie Chip */}
              {similarMode && selectedMovie && (
                <div className="movie-chip flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-extrabold tracking-wide text-orange-400 select-none animate-fade-in self-start sm:self-auto">
                  <span>🎬 {selectedMovie.title} ({selectedMovie.year})</span>
                  <button 
                    onClick={handleExitSimilarMode}
                    className="hover:text-white cursor-pointer transition-colors p-0.5"
                    title="Exit Similar Mode"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Helper Subtext */}
              {!similarMode && !searchQuery && (
                <span className="text-[9px] text-slate-500 uppercase tracking-widest font-extrabold pr-2 select-none animate-pulse">
                  Get similar movie recommendations
                </span>
              )}
            </div>
          </div>
        </header>

        {/* GENRE NAVIGATION BAR */}
        <section className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-orange-500 flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-500 animate-pulse" /> Discover by Genre
            </h2>
            {activeSearch && (
              <button 
                onClick={handleClearSearch}
                className="text-xs text-slate-400 hover:text-white transition-colors flex items-center gap-1 font-bold"
              >
                Back to genres <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>
          
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 py-1">
            {GENRES.map((genre) => {
              const isSelected = selectedGenre === genre && !activeSearch && !similarMode;
              return (
                <button
                  key={genre}
                  onClick={() => {
                    setSelectedGenre(genre);
                    if (similarMode) {
                      setSelectedMovie(null);
                      setSimilarMode(false);
                      setSimilarPage(1);
                      setHasMoreSimilar(true);
                      setDiscoveryLoading(false);
                      setSearchQuery('');
                      setActiveSearch('');
                      setSourceGenres([]);
                      setShowSuggestions(false);
                      window.history.pushState({}, '', '/');
                      fetchRecommendations(genre, '', 1, false);
                    } else {
                      handleClearSearch();
                    }
                  }}
                  className={`px-5 py-2.5 rounded-full text-xs font-extrabold tracking-wide transition-all duration-300 whitespace-nowrap cursor-pointer ${
                    isSelected 
                      ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30 border border-orange-500/25 scale-105'
                      : 'bg-zinc-950/60 border border-white/5 text-slate-300 hover:bg-zinc-900/80 hover:text-white hover:border-orange-500/40'
                  } backdrop-blur-sm`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="mb-8 p-5 rounded-2xl bg-rose-950/30 border border-rose-500/20 text-rose-300 text-sm backdrop-blur-md">
            <p className="font-semibold text-rose-200">Retrieval Error</p>
            <p className="text-xs mt-1 text-rose-300/80">{error}</p>
            <button 
              onClick={() => fetchRecommendations(selectedGenre, activeSearch, page, false)}
              className="mt-3 text-xs bg-orange-600 text-white font-bold px-3.5 py-1.5 rounded-lg hover:bg-orange-700 transition-colors"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* LOADING SHIMMER SKELTON */}
        {loading ? (
          <div className="space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 aspect-video rounded-3xl shimmer-bg" />
              <div className="lg:col-span-4 space-y-4">
                <div className="h-8 w-2/3 rounded shimmer-bg" />
                <div className="h-4 w-1/3 rounded shimmer-bg" />
                <div className="h-20 rounded shimmer-bg" />
                <div className="h-10 rounded shimmer-bg" />
              </div>
            </div>
            <div className="space-y-4">
              <div className="h-6 w-48 rounded shimmer-bg" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((idx) => (
                  <div key={idx} className="aspect-[2/3] rounded-2xl shimmer-bg" />
                ))}
              </div>
            </div>
          </div>
        ) : discoveryLoading ? (
          // Dedicated Discovery Loading State
          <div className="space-y-12 animate-fade-in">
            {/* Loading Banner */}
            {selectedMovie && (
              <div className="similar-banner flex items-center justify-between p-6 rounded-3xl">
                <div className="flex items-center gap-4">
                  <Loader2 className="w-6 h-6 text-orange-500 animate-spin" />
                  <span className="text-sm font-extrabold text-slate-200 tracking-wide discovery-loading-text uppercase">
                    Finding cinematic masterpieces similar to "{selectedMovie.title}" ({selectedMovie.year})...
                  </span>
                </div>
              </div>
            )}

            {/* Skeleton Grid */}
            <div className="space-y-4">
              <div className="h-6 w-48 rounded bg-zinc-950/20 border border-white/5 animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((idx) => (
                  <div key={idx} className="aspect-[2/3] rounded-2xl shimmer-bg" />
                ))}
              </div>
            </div>
          </div>
        ) : (
          featuredMovie && (
            <div className="space-y-12 animate-fade-in">
              
              {/* SIMILAR MODE BANNER */}
              {similarMode && selectedMovie && (
                <div className="similar-banner flex flex-col sm:flex-row items-center gap-6 p-5 rounded-3xl relative overflow-hidden animate-fade-in">
                  {selectedMovie.poster && (
                    <img 
                      src={selectedMovie.poster} 
                      alt={selectedMovie.title} 
                      className="w-12 sm:w-16 h-auto aspect-[2/3] object-cover rounded-xl border border-white/10 shadow-lg flex-shrink-0"
                    />
                  )}
                  <div className="flex-1 text-center sm:text-left min-w-0">
                    <span className="text-[10px] text-orange-500 font-extrabold uppercase tracking-widest flex items-center justify-center sm:justify-start gap-1.5 mb-1 animate-pulse">
                      <Sparkles className="w-3.5 h-3.5" /> Similar Discovery Mode
                    </span>
                    <h3 className="text-lg font-black text-slate-100 tracking-wide line-clamp-1">
                      Showing recommendations similar to "{selectedMovie.title}" ({selectedMovie.year})
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 font-medium leading-relaxed">
                      These curated recommendations are dynamically computed based on your selected title. Click any recommendation card to chain recommendations infinitely!
                    </p>
                  </div>
                  <button
                    onClick={handleExitSimilarMode}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-zinc-950 border border-white/10 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white hover:border-orange-500/40 transition-all shadow-md cursor-pointer whitespace-nowrap animate-fade-in"
                  >
                    Change Movie
                  </button>
                </div>
              )}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* CINEMATIC TRAILER CONTAINER */}
                <div ref={trailerRef} className="lg:col-span-8 w-full relative group">
                  <div className="relative aspect-video w-full rounded-3xl overflow-hidden bg-black border border-white/5 shadow-2xl transition-all duration-500 group-hover:border-orange-500/20 group-hover:shadow-[0_10px_40px_-15px_rgba(255,81,0,0.15)]">
                    
                    {isPlayingTrailer ? (
                      featuredMovie.trailerUrl ? (
                        <iframe
                          src={`${featuredMovie.trailerUrl}?autoplay=1&rel=0`}
                          title={`${featuredMovie.title} Trailer`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-none"
                        />
                      ) : (
                        <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center gap-4 text-slate-400">
                          <Play className="w-16 h-16 text-orange-500 animate-pulse" />
                          <span className="text-sm font-medium">Trailer Unavailable for this title</span>
                        </div>
                      )
                    ) : (
                      /* USER PLAY INTERACTION */
                      <div 
                        onClick={() => {
                          if (isEnriched || featuredMovie.trailerUrl) {
                            setIsPlayingTrailer(true);
                          }
                        }}
                        className="absolute inset-0 w-full h-full cursor-pointer flex flex-col items-center justify-center bg-cover bg-center relative"
                        style={{ backgroundImage: `url(${featuredMovie.backdrop})` }}
                      >
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-colors group-hover:bg-black/50" />
                        
                        {/* Play overlay button, displays a spinner if enrichment details are not yet resolved */}
                        <div className="relative z-10 p-5 rounded-full bg-gradient-to-tr from-orange-600 to-red-600 text-white shadow-2xl shadow-orange-500/40 hover:scale-110 active:scale-95 transition-all duration-300 flex items-center justify-center animate-bounce-subtle">
                          {!isEnriched && !featuredMovie.trailerUrl ? (
                            <RefreshCw className="w-9 h-9 text-white animate-spin" />
                          ) : (
                            <Play className="w-10 h-10 text-white fill-white translate-x-0.5" />
                          )}
                        </div>
                        
                        <div className="relative z-10 mt-4 flex flex-col items-center gap-1.5 text-center">
                          <span className="text-lg font-black tracking-wider uppercase text-white drop-shadow-md px-4 line-clamp-1">
                            {!isEnriched && !featuredMovie.trailerUrl ? 'Locating Official Trailer...' : `Play ${featuredMovie.title} Trailer`}
                          </span>
                          <span className="text-xs text-orange-400 font-bold tracking-widest flex items-center gap-1 text-center bg-black/40 px-3 py-1 rounded-full border border-orange-500/20 backdrop-blur-md">
                            <Volume2 className="w-3.5 h-3.5" /> Volume set to 100%
                          </span>
                        </div>
                      </div>
                    )}

                    {/* DYNAMIC CYCLE NAV BUTTONS OVERLAY ON TRAILER PANEL */}
                    {recommendations.length > 1 && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCyclePrev();
                          }}
                          className="absolute left-4 top-1/2 -translate-y-1/2 cursor-pointer w-11 h-11 rounded-full bg-black/60 border border-white/10 text-white hover:bg-orange-600 hover:border-orange-500/40 hover:scale-110 transition-all flex items-center justify-center backdrop-blur-md z-20 group/btn shadow-lg"
                          title="Previous Movie"
                        >
                          <ChevronLeft className="w-6 h-6 transition-transform group-hover/btn:-translate-x-0.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCycleNext();
                          }}
                          className="absolute right-4 top-1/2 -translate-y-1/2 cursor-pointer w-11 h-11 rounded-full bg-black/60 border border-white/10 text-white hover:bg-orange-600 hover:border-orange-500/40 hover:scale-110 transition-all flex items-center justify-center backdrop-blur-md z-20 group/btn shadow-lg"
                          title="Next Movie"
                        >
                          <ChevronRight className="w-6 h-6 transition-transform group-hover/btn:translate-x-0.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* CINEMATIC HIGHLIGHT PANEL */}
                <div className="lg:col-span-4 space-y-6">
                  <div>
                    <h2 className="text-3xl font-black tracking-tight text-white leading-tight">
                      {featuredMovie.title}
                    </h2>
                    
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-2 font-bold">
                      <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-slate-400" /> {featuredMovie.year}</span>
                      <span className="w-1 h-1 bg-slate-700 rounded-full" />
                      
                      {/* Runtime display with lazy layout support */}
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {!isEnriched ? (
                          <span className="inline-block h-3.5 w-12 rounded bg-white/5 animate-pulse" />
                        ) : (
                          featuredMovie.runtime
                        )}
                      </span>
                    </div>
                  </div>

                  {/* RATINGS DASHBOARD GRID */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-amber-500/5 border border-amber-500/15">
                      <span className="text-[10px] text-amber-500 uppercase font-extrabold tracking-wider mb-1 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-500" /> IMDb Score
                      </span>
                      <span className="text-xl font-black text-slate-100">{featuredMovie.imdbRating}</span>
                    </div>

                    <div className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-rose-500/5 border border-rose-500/15">
                      <span className="text-[10px] text-rose-400 uppercase font-extrabold tracking-wider mb-1">
                        🍅 Tomatoes
                      </span>
                      <span className="text-xl font-black text-slate-100">{featuredMovie.rtRating}</span>
                    </div>
                  </div>

                  {/* DIRECT CYCLE ACTIONS */}
                  <div className="flex gap-3">
                    <button
                      onClick={handleCyclePrev}
                      className="flex-1 cursor-pointer py-3.5 rounded-2xl bg-[#09090b] border border-white/5 hover:border-orange-500/30 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white transition-all flex items-center justify-center gap-1.5"
                    >
                      <ChevronLeft className="w-4 h-4" /> Back
                    </button>
                    <button
                      onClick={handleCycleNext}
                      className="flex-1 cursor-pointer py-3.5 rounded-2xl bg-gradient-to-r from-orange-600 to-orange-500 text-white text-xs font-bold uppercase tracking-wider shadow-lg shadow-orange-600/10 hover:scale-103 transition-all flex items-center justify-center gap-1.5"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* STREAMING PLATFORMS CONTAINER WITH 30-50% LARGER PLATFORM BADGES */}
                  {featuredMovie.streamingPlatforms && featuredMovie.streamingPlatforms.length > 0 && (
                    <div className="p-5 rounded-2xl bg-[#09090b]/80 border border-white/5 space-y-4">
                      <div className="flex items-center gap-2">
                        <Tv className="w-4 h-4 text-orange-500" />
                        <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest">Where to Stream</span>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {featuredMovie.streamingPlatforms.map((platform) => (
                          <PlatformBadge key={platform} platform={platform} />
                        ))}
                      </div>
                      {featuredMovie.streamingPlatforms.some(p => p.toLowerCase() === 'max') && (
                        <p className="flex items-center gap-1.5 text-[10px] text-slate-400 font-semibold tracking-wide mt-1">
                          <span className="text-orange-500/70">ⓘ</span> HBO Max content is currently streamed through JioHotstar in India.
                        </p>
                      )}
                    </div>
                  )}

                  {/* DUBBED LANGUAGES AVAILABILITY BADGE */}
                  {isEnriched && featuredMovie.dubbedLanguages && featuredMovie.dubbedLanguages.length > 0 && (
                    <DubbedLanguagesBadge languages={featuredMovie.dubbedLanguages} />
                  )}
                </div>
              </section>

              {/* MOVIE DETAILED INFORMATION CARD */}
              <section className="glass-panel p-6 sm:p-8 rounded-3xl relative overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start relative z-10">
                  
                  {/* POSTER CARD */}
                  <div className="md:col-span-3 flex justify-center">
                    <div className="relative aspect-[2/3] w-48 rounded-2xl overflow-hidden shadow-2xl border border-white/10 group">
                      <MoviePoster
                        src={featuredMovie.poster}
                        alt={featuredMovie.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                  </div>

                  {/* DETAILED STATS */}
                  <div className="md:col-span-9 space-y-6">
                    <div>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {featuredMovie.genre.map((g) => (
                          <span 
                            key={g} 
                            className="text-[9px] font-extrabold text-slate-300 bg-zinc-900 border border-zinc-800 px-3 py-1 rounded-full uppercase tracking-widest"
                          >
                            {g}
                          </span>
                        ))}
                      </div>
                      <h3 className="text-xl font-black text-white uppercase tracking-wide">Storyline</h3>
                      <p className="text-slate-300 text-sm leading-relaxed mt-2 max-w-3xl font-medium">
                        {featuredMovie.plot}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-white/5 pt-5">
                      <div className="space-y-1">
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest font-extrabold block">
                          Director
                        </span>
                        <span className="text-sm font-bold text-slate-200">
                          {!isEnriched ? (
                            <span className="inline-block h-4 w-28 rounded bg-white/5 animate-pulse" />
                          ) : (
                            featuredMovie.director
                          )}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest font-extrabold block">
                          Main Cast
                        </span>
                        
                        {!isEnriched ? (
                          <div className="flex gap-2 flex-wrap">
                            {[1, 2, 3, 4].map(i => (
                              <span key={i} className="h-6 w-20 rounded-lg bg-white/5 animate-pulse" />
                            ))}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {featuredMovie.actors.map((actor) => (
                              <span 
                                key={actor}
                                className="text-[11px] bg-[#09090b] border border-white/5 rounded-lg px-2.5 py-1 text-slate-300 font-bold hover:border-orange-500/20 hover:text-white transition-colors flex items-center gap-1.5"
                              >
                                <User className="w-3.5 h-3.5 text-slate-500" /> {actor}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* RECOMMENDED STRIP (3 MOVIE CARDS ROW) - COMPACTED MOVIE POSTER CARDS (~20% HEIGHT REDUCTION) */}
              <section id="recommendations-section" className="space-y-3.5">
                <div id="recommendations-section-header" className="flex items-center justify-between border-b border-white/5 pb-2">
                  <div>
                    <h3 className="text-md font-black tracking-wider text-white uppercase">
                      Similar Recommendations
                    </h3>
                    <p className="text-[11px] text-slate-400">Handpicked alternatives in the same collection</p>
                  </div>
                  {activeSearch && (
                    <span className="text-[10px] bg-orange-500/10 text-orange-400 border border-orange-500/20 px-2.5 py-1 rounded-lg font-bold">
                      Matches: "{activeSearch}"
                    </span>
                  )}
                </div>

                <div className="max-w-6xl mx-auto w-full">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4.5">
                    {similarRecommendations.map((movie) => {
                      const sharedGenres = similarMode && selectedMovie
                        ? movie.genre.filter(g => sourceGenres.includes(g)).slice(0, 3)
                        : [];
                      return (
                        <div
                          key={movie.id}
                          onClick={() => handleSelectRecommendation(movie)}
                          className="similar-card movie-card-glow glass-panel rounded-xl overflow-hidden cursor-pointer flex flex-col h-full border border-white/5 shadow-md select-none group transition-all duration-300 hover:-translate-y-0.5 hover:border-orange-500/20 w-full max-w-[220px] mx-auto"
                        >
                          {/* Perfect vertical aspect ratio preserves true movie poster visibility */}
                          <div className="relative aspect-[2/3] w-full bg-[#050508] overflow-hidden">
                            <MoviePoster
                              src={movie.poster}
                              alt={movie.title}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                            <div className="absolute top-2 right-2 bg-black/80 backdrop-blur-md border border-white/10 rounded-lg px-2 py-0.5 flex items-center gap-1">
                              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                              <span className="text-xs font-bold text-slate-200">{movie.imdbRating}</span>
                            </div>
                          </div>
                          
                          <div className="similar-card-padding p-3 flex flex-col flex-grow justify-between gap-1 bg-black/40">
                            <div>
                              <h4 className="text-xs font-black text-slate-100 tracking-wide line-clamp-1 group-hover:text-orange-500 transition-colors">
                                {movie.title}
                              </h4>
                              <p className="text-[9px] text-slate-500 font-bold">{movie.year}</p>
                            </div>
                            <p className="similar-card-plot text-[11px] text-slate-400 line-clamp-2 leading-snug font-medium">
                              {movie.plot}
                            </p>
                            
                            {/* Because you liked / active genre context */}
                            <div className="mt-1.5 pt-1.5 border-t border-white/5 flex flex-wrap gap-1">
                              {similarMode && selectedMovie ? (
                                sharedGenres.length > 0 ? (
                                  <div className="flex flex-col">
                                    <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Because you liked:</span>
                                    <span className="text-[10px] text-orange-500/90 font-black mt-0.5">{sharedGenres.join(' · ')}</span>
                                  </div>
                                ) : (
                                  <div className="flex flex-col">
                                    <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Because you liked:</span>
                                    <span className="text-[10px] text-orange-500/90 font-black mt-0.5">Similar Plot</span>
                                  </div>
                                )
                              ) : (
                                <span className="text-[10px] text-orange-500/90 font-black flex items-center gap-1">
                                  ✓ {selectedGenre}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* SUGGEST NEXT / LOAD MORE BUTTON & FOOTER TEXT - COMPACT INTER-SPACING */}
              <section id="suggest-next-section" className="flex flex-col items-center justify-center pt-1.5 mt-1.5">
                {similarMode ? (
                  hasMoreSimilar ? (
                    <button
                      onClick={handleLoadMoreSimilar}
                      disabled={loadMoreLoading}
                      className="group relative cursor-pointer px-7 py-3.5 rounded-xl bg-gradient-to-r from-orange-600 via-orange-500 to-red-600 text-white font-extrabold text-xs uppercase tracking-widest shadow-lg shadow-orange-600/10 hover:scale-103 active:scale-97 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {loadMoreLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 text-white animate-spin animate-spin-reverse" />
                          Loading Recommendations...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
                          Load More Similar Movies
                          <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="text-[10px] text-orange-500/90 font-extrabold uppercase tracking-widest border border-orange-500/20 bg-orange-500/5 px-4 py-2.5 rounded-xl animate-pulse">
                      No more similar movies available. Try a different movie.
                    </span>
                  )
                ) : (
                  <button
                    onClick={handleSuggestNext}
                    disabled={suggestLoading}
                    className="group relative cursor-pointer px-7 py-3.5 rounded-xl bg-gradient-to-r from-orange-600 via-orange-500 to-red-600 text-white font-extrabold text-xs uppercase tracking-widest shadow-lg shadow-orange-600/10 hover:scale-103 active:scale-97 transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-white animate-pulse" />
                    Suggest Next Movies
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                )}
                
                <p className="text-[9px] text-slate-500 mt-2 font-bold uppercase tracking-wider text-center">
                  {similarMode 
                    ? "Explore deep cuts and cinematic gems similar to your selected favorite." 
                    : "Variety ensured without duplication. Infinite suggestions available from a pool of 1M+ movies."}
                </p>
              </section>

              {/* CREATOR CREDIT FOOTER - CLICKABLE LINKEDIN BADGE WITH DYNAMIC HOVER GLOWS */}
              <footer className="flex items-center justify-center gap-3 pt-6 border-t border-white/5 mt-6 select-none">
                <span className="text-sm text-slate-200 uppercase tracking-widest font-black flex items-center gap-2">
                  Made with 🍿 by{" "}
                  <a
                    href="https://www.linkedin.com/in/rahulkumar1106/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white hover:text-orange-500 hover:drop-shadow-[0_0_10px_rgba(249,115,22,0.85)] transition-all duration-300 underline underline-offset-4 decoration-orange-500/20 hover:decoration-orange-500 cursor-pointer"
                  >
                    Rahul Kumar
                  </a>
                </span>
                <div className="relative w-8 h-8 rounded-full overflow-hidden border border-orange-500/20 shadow-md shadow-orange-500/5 hover:border-orange-500/50 transition-colors">
                  <img
                    src="/rahul_kumar_profile.png"
                    alt="Rahul Kumar Profile"
                    className="w-full h-full object-cover"
                  />
                </div>
              </footer>

            </div>
          )
        )}

      </div>
    </main>
  );
}
