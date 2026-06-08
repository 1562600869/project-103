/** OMDb API 单条搜索结果 */
export interface Movie {
  imdbID: string;
  Title: string;
  Year: string;
  Type: string;
  Poster: string;
}

/** OMDb API 搜索响应 */
export interface OMDbSearchResponse {
  Search?: Movie[];
  totalResults?: string;
  Response: string;
  Error?: string;
}

/** OMDb API 详情响应（用于获取 Genre） */
export interface OMDbDetailResponse {
  imdbID: string;
  Title: string;
  Year: string;
  Genre: string;
  Poster: string;
  Response: string;
  Error?: string;
}

/** 应用内部状态 */
export type SearchStatus = 'idle' | 'loading' | 'success' | 'empty' | 'error';

/** 带详情的电影（含 Genre 列表） */
export interface MovieWithGenres extends Movie {
  genres: string[];
}
