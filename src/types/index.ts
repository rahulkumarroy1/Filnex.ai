export interface Movie {
  id: string; // TMDB ID
  imdbId?: string; // OMDb ID
  title: string;
  year: string;
  genre: string[];
  runtime: string;
  director: string;
  actors: string[];
  imdbRating: string;
  rtRating: string;
  tmdbRating: string;
  boxOffice: string;
  plot: string;
  poster: string;
  backdrop: string;
  trailerUrl: string; // Embeddable YouTube URL
  streamingPlatforms: string[]; // OTT platforms like Netflix, Prime Video, etc.
  dubbedLanguages?: string[]; // Available dubbed/translated languages
}

export interface RecommendationResponse {
  featured: Movie;
  recommendations: Movie[];
}

export interface SearchSuggestion {
  id: string;
  title: string;
  year: string;
  poster: string;
  genres: string[];
}

export interface SelectedMovie {
  id: string;
  title: string;
  year: string;
  poster: string;
}

export interface DiscoveryCacheEntry {
  movie: SelectedMovie;
  recommendations: Movie[];
  timestamp: number;
  sourceGenres?: string[];
}
