import type { Genre, Poster } from '../../../type'
import { formatPrice } from '../../shared/formatPrice'

type Props = {
  genres: Genre[]
  posters: Poster[]
  selectedGenreId: string
  loading: boolean
  error: string
  cartReady: boolean
  onAddToCart: (itemId: string) => void
  onSelectGenre: (genreId: string) => void
}

function CatalogSection({
  genres,
  posters,
  selectedGenreId,
  loading,
  error,
  cartReady,
  onAddToCart,
  onSelectGenre,
}: Props) {
  const visiblePosters =
    selectedGenreId === 'all'
      ? posters
      : posters.filter((poster) => poster.genre.id === selectedGenreId)

  return (
    <section className="shop-section" id="shop" aria-labelledby="shop-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">THE GOOD STUFF</p>
          <h2 id="shop-title">Music on the wall, <span>your way.</span></h2>
        </div>
        <span className="product-count">{posters.length.toString().padStart(2, '0')} POSTERS</span>
      </div>
      <div className="genre-filter" role="group" aria-label="Filter posters by genre">
        <button
          className={selectedGenreId === 'all' ? 'genre-filter__active' : ''}
          type="button"
          aria-pressed={selectedGenreId === 'all'}
          onClick={() => onSelectGenre('all')}
        >
          All sounds
        </button>
        {genres.map((genre) => (
          <button
            className={selectedGenreId === genre.id ? 'genre-filter__active' : ''}
            type="button"
            aria-pressed={selectedGenreId === genre.id}
            key={genre.id}
            onClick={() => onSelectGenre(genre.id)}
          >
            {genre.name}
          </button>
        ))}
      </div>
      {loading && <p className="shop-message" role="status">Loading the good stuff…</p>}
      {error && (
        <p className="shop-message shop-message--error" role="alert">
          {error} Make sure the API is running, then refresh.
        </p>
      )}
      {!loading && !error && posters.length === 0 && (
        <p className="shop-message">The first posters are on their way.</p>
      )}
      {!loading && !error && posters.length > 0 && visiblePosters.length === 0 && (
        <p className="shop-message">No posters in this genre just yet.</p>
      )}
      {!loading && !error && visiblePosters.length > 0 && (
        <div className="product-grid">
          {visiblePosters.map((poster, index) => (
            <article className="product-card" key={poster.id}>
              <div className={`product-art product-art--${poster.genre.slug}`}>
                {poster.imageUrl ? (
                  <img className="product-art__image" src={poster.imageUrl} alt={`${poster.title} poster`} />
                ) : (
                  <div className="product-art__placeholder">
                    <span className="product-art__edition">{poster.genre.name.toUpperCase()} · Nº 0{index + 1}</span>
                    <span className="product-art__symbol" aria-hidden="true">♫</span>
                    <span className="product-art__title">{poster.title}</span>
                    <span className="product-art__artist">{poster.artist || 'NERDVANA ORIGINAL'}</span>
                    <span className="product-art__footer">A PRINT FOR THE DAYDREAMERS</span>
                  </div>
                )}
              </div>
              <div className="product-card__details">
                <div>
                  <h3>{poster.title}</h3>
                  <p>{poster.artist || poster.genre.name} · {poster.genre.name}</p>
                  {(poster.album || poster.song) && (
                    <p className="product-card__music">
                      {[poster.album, poster.song].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                <span className="product-card__price">{formatPrice(poster.priceMillimes)}</span>
              </div>
              <div className="product-card__meta">{poster.size} PRINT</div>
              <button
                className="add-button"
                type="button"
                disabled={!cartReady}
                onClick={() => onAddToCart(poster.id)}
              >
                Add poster to bag <span aria-hidden="true">+</span>
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default CatalogSection
