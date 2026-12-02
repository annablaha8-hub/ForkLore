import './StoryCard.css'

const STATUS_LABELS = { DRAFT: 'Draft', PUBLISHED: 'Published', ARCHIVED: 'Archived' }

/**
 * A story's status as a colored dot and a word: green for published, amber for draft and grey for
 * archived.
 *
 * @param status "DRAFT", "PUBLISHED" or "ARCHIVED"
 */
function StoryStatus({ status = '' }) {
  return (
    <span className={`story-card-fact story-status-${status.toLowerCase()}`}>
      <span className="story-status-dot" aria-hidden="true" />
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

export default StoryStatus
