import { useState, useCallback, useRef } from 'react'
import './MovieSearch.css'

interface Movie {
  Title: string
  Year: string
  imdbID: string
  Type: string
  Poster: string
}

interface OmdbSearchResponse {
  Search?: Movie[]
  totalResults?: string
  Response: string
  Error?: string
}

const API_KEY = import.meta.env.VITE_OMDB_API_KEY || '4a3b711b'

function MovieSearch() {
  const [query, setQuery] = useState('')
  const [movies, setMovies] = useState<Movie[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searched, setSearched] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const search = useCallback(async (searchQuery?: string) => {
    const q = (searchQuery ?? query).trim()
    if (!q) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)
    setSearched(true)

    try {
      const res = await fetch(
        `https://www.omdbapi.com/?apikey=${API_KEY}&s=${encodeURIComponent(q)}`,
        { signal: controller.signal }
      )
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const data: OmdbSearchResponse = await res.json()
      if (data.Response === 'True' && data.Search) {
        setMovies(data.Search)
      } else {
        setMovies([])
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      setError('网络请求失败，请检查网络后重试')
      setMovies([])
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
      }
    }
  }, [query])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    search()
  }

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    img.style.display = 'none'
    img.parentElement?.classList.add('poster-fallback')
  }

  return (
    <div className="movie-search">
      <h1 className="title">Movie Search</h1>

      <form className="search-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          className="search-input"
          placeholder="输入电影名称..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className="search-btn" disabled={loading || !query.trim()}>
          {loading ? '搜索中...' : '搜索'}
        </button>
      </form>

      {loading && (
        <div className="status">
          <div className="spinner" />
          <p>正在搜索...</p>
        </div>
      )}

      {error && (
        <div className="status error">
          <p>{error}</p>
          <button className="retry-btn" onClick={() => search()}>重试</button>
        </div>
      )}

      {!loading && !error && searched && movies.length === 0 && (
        <div className="status empty">
          <p>未找到相关电影</p>
        </div>
      )}

      {movies.length > 0 && (
        <ul className="movie-list">
          {movies.map((movie) => (
            <li key={movie.imdbID} className="movie-card">
              <div className="poster-wrapper">
                {movie.Poster && movie.Poster !== 'N/A' ? (
                  <img
                    src={movie.Poster}
                    alt={movie.Title}
                    className="poster"
                    onError={handleImgError}
                  />
                ) : null}
                {(!movie.Poster || movie.Poster === 'N/A') && (
                  <div className="poster-fallback-inner">
                    <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="2" y="3" width="20" height="18" rx="2" />
                      <circle cx="8" cy="10" r="2" />
                      <path d="M21 15l-5-5L5 21" />
                    </svg>
                    <span>暂无海报</span>
                  </div>
                )}
              </div>
              <div className="movie-info">
                <h3 className="movie-title">{movie.Title}</h3>
                <span className="movie-year">{movie.Year}</span>
                <span className="movie-type">{movie.Type}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default MovieSearch
