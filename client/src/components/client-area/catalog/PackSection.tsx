import type { Pack } from '../../../type'
import { formatPrice } from '../../shared/formatPrice'

type Props = {
  packs: Pack[]
  loading: boolean
  cartReady: boolean
  onAddToCart: (itemId: string) => void
}

function PackSection({ packs, loading, cartReady, onAddToCart }: Props) {
  return (
    <section className="shop-section pack-section" id="packs" aria-labelledby="packs-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">PICKED BY NERDVANA</p>
          <h2 id="packs-title">Curated packs, <span>no skips.</span></h2>
        </div>
        <span className="product-count">UP TO 5 POSTERS · STICKERS INCLUDED</span>
      </div>
      {!loading && packs.length === 0 && (
        <p className="shop-message">Our first curated packs are on their way.</p>
      )}
      <div className="pack-grid">
        {packs.map((pack) => (
          <article className="pack-card" key={pack.id}>
            <div className="pack-card__art" aria-hidden="true">
              <span className="pack-card__badge">{pack.posters.length} POSTER PACK</span>
              <div className="pack-card__prints">
                {pack.posters.slice(0, 5).map((poster, index) => (
                  <span className={`pack-card__print pack-card__print--${index + 1}`} key={poster.id}>
                    {poster.genre.name}
                  </span>
                ))}
              </div>
              <span className="pack-card__sticker">✦ FREE STICKERS ✦</span>
            </div>
            <div className="pack-card__details">
              <div>
                <h3>{pack.title}</h3>
                <p>{pack.description}</p>
                <p>{pack.posters.map((poster) => poster.title).join(' · ')}</p>
              </div>
              <span className="product-card__price">{formatPrice(pack.priceMillimes)}</span>
            </div>
            <button
              className="add-button"
              type="button"
              disabled={!cartReady}
              onClick={() => onAddToCart(pack.id)}
            >
              Add pack to bag <span aria-hidden="true">+</span>
            </button>
          </article>
        ))}
      </div>
    </section>
  )
}

export default PackSection
