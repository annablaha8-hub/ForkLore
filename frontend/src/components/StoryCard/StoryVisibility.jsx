import LinkIcon from '@mui/icons-material/Link'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import PublicIcon from '@mui/icons-material/Public'

import './StoryCard.css'

const VISIBILITIES = {
  PUBLIC: { label: 'Public', Icon: PublicIcon },
  UNLISTED: { label: 'Unlisted', Icon: LinkIcon },
  PRIVATE: { label: 'Private', Icon: LockOutlinedIcon },
}

/**
 * Who can find a story, as a small icon and a word.
 *
 * @param visibility "PUBLIC", "UNLISTED" or "PRIVATE"
 */
function StoryVisibility({ visibility = '' }) {
  const known = VISIBILITIES[visibility]
  const Icon = known?.Icon ?? LockOutlinedIcon
  return (
    <span className="story-card-fact">
      <Icon aria-hidden="true" />
      {known?.label ?? visibility}
    </span>
  )
}

export default StoryVisibility
