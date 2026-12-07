import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="empty">
      <h1 style={{ fontSize: '1.8rem' }}>Page not found</h1>
      <p style={{ marginTop: 10 }}>This page may have moved, or the piece may no longer be on display.</p>
      <p>
        <Link className="btn go" href="/gallery">
          Browse the gallery
        </Link>
      </p>
    </div>
  )
}
