import { useState, useCallback, useRef } from 'react';
import type {
  Movie,
  MovieWithGenres,
  OMDbSearchResponse,
  OMDbDetailResponse,
  SearchStatus,
} from '../types/movie';
import './MovieSearch.css';

// OMDb API 密钥（免费版每天 1000 次请求）
// 如需替换，可前往 https://www.omdbapi.com/apikey.aspx 申请
const API_KEY = 'b9bd48a6';
const BASE_URL = 'https://www.omdbapi.com/';

/** 图片加载失败时的占位 SVG（data URI） */
const PLACEHOLDER_IMG =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="200" height="300" viewBox="0 0 200 300">
      <rect width="200" height="300" fill="#2a2a3a"/>
      <text x="100" y="140" text-anchor="middle" fill="#888" font-size="14" font-family="sans-serif">No Poster</text>
      <text x="100" y="165" text-anchor="middle" fill="#666" font-size="12" font-family="sans-serif">Available</text>
    </svg>
  `);

/**
 * 搜索电影并获取详情（Genre 需要单独请求详情接口）
 */
async function searchMovies(query: string): Promise<MovieWithGenres[]> {
  // 第一步：搜索
  const searchParams = new URLSearchParams({
    apikey: API_KEY,
    s: query,
    type: 'movie',
  });
  const searchRes = await fetch(`${BASE_URL}?${searchParams}`);

  if (!searchRes.ok) {
    throw new Error(`HTTP ${searchRes.status}: ${searchRes.statusText}`);
  }

  const searchData: OMDbSearchResponse = await searchRes.json();

  if (searchData.Response === 'False') {
    // OMDb 在找不到结果或出错时 Response 为 "False"
    if (searchData.Error === 'Movie not found!') {
      return []; // 空结果
    }
    throw new Error(searchData.Error || 'API 返回错误');
  }

  const movies: Movie[] = searchData.Search ?? [];

  // 第二步：并发获取每部电影的详情以拿到 Genre
  const detailPromises = movies.map(async (movie): Promise<MovieWithGenres> => {
    try {
      const detailParams = new URLSearchParams({
        apikey: API_KEY,
        i: movie.imdbID,
      });
      const detailRes = await fetch(`${BASE_URL}?${detailParams}`);
      if (!detailRes.ok) {
        return { ...movie, genres: [] };
      }
      const detail: OMDbDetailResponse = await detailRes.json();
      const genres =
        detail.Response === 'True' && detail.Genre
          ? detail.Genre.split(',').map((g) => g.trim())
          : [];
      return { ...movie, genres };
    } catch {
      // 单部详情获取失败不影响整体
      return { ...movie, genres: [] };
    }
  });

  return Promise.all(detailPromises);
}

export default function MovieSearch() {
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState<MovieWithGenres[]>([]);
  const [status, setStatus] = useState<SearchStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const handleSearch = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed) return;

    // 取消上一次未完成的请求
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus('loading');
    setErrorMsg('');
    setMovies([]);

    try {
      const results = await searchMovies(trimmed);
      if (controller.signal.aborted) return; // 已被新请求替代

      if (results.length === 0) {
        setStatus('empty');
      } else {
        setMovies(results);
        setStatus('success');
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      setStatus('error');
      if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('未知错误，请稍后重试');
      }
    }
  }, [query]);

  /** 支持回车搜索 */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSearch();
  };

  /** 图片加载失败时替换为占位图 */
  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.src !== PLACEHOLDER_IMG) {
      img.src = PLACEHOLDER_IMG;
    }
  };

  return (
    <div className="movie-search">
      <h1>🎬 电影搜索</h1>
      <p className="subtitle">输入电影名称，搜索海报、年份和类型信息</p>

      {/* 搜索栏 */}
      <div className="search-bar">
        <input
          type="text"
          className="search-input"
          placeholder="输入电影名称，例如：Inception"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="电影名称"
        />
        <button
          className="search-btn"
          onClick={handleSearch}
          disabled={status === 'loading' || !query.trim()}
        >
          {status === 'loading' ? '搜索中...' : '搜索'}
        </button>
      </div>

      {/* 加载状态 */}
      {status === 'loading' && (
        <div className="status loading" role="status">
          <div className="spinner" aria-hidden="true" />
          <span>正在搜索 "{query.trim()}"...</span>
        </div>
      )}

      {/* 空结果 */}
      {status === 'empty' && (
        <div className="status empty" role="status">
          <span className="status-icon">🔍</span>
          <p>未找到与 "<strong>{query.trim()}</strong>" 相关的电影</p>
          <p className="hint">请尝试其他关键词</p>
        </div>
      )}

      {/* 网络错误 */}
      {status === 'error' && (
        <div className="status error" role="alert">
          <span className="status-icon">⚠️</span>
          <p>搜索失败，请检查网络连接后重试</p>
          <p className="error-detail">{errorMsg}</p>
          <button className="retry-btn" onClick={handleSearch}>
            重试
          </button>
        </div>
      )}

      {/* 搜索结果列表 */}
      {status === 'success' && (
        <div className="results">
          <p className="result-count">共找到 {movies.length} 部结果</p>
          <div className="movie-grid">
            {movies.map((movie) => (
              <article key={movie.imdbID} className="movie-card">
                <div className="poster-wrapper">
                  <img
                    className="poster"
                    src={
                      movie.Poster && movie.Poster !== 'N/A'
                        ? movie.Poster
                        : PLACEHOLDER_IMG
                    }
                    alt={`${movie.Title} 海报`}
                    onError={handleImgError}
                    loading="lazy"
                  />
                </div>
                <div className="movie-info">
                  <h3 className="movie-title" title={movie.Title}>
                    {movie.Title}
                  </h3>
                  <span className="movie-year">📅 {movie.Year}</span>
                  <span className="movie-type">🎞️ {movie.Type}</span>
                  {movie.genres.length > 0 && (
                    <ul className="genre-list">
                      {movie.genres.map((genre) => (
                        <li key={genre} className="genre-tag">
                          {genre}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
