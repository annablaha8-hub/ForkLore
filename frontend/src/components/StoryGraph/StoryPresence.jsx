import { Avatar, AvatarGroup, Tooltip } from '@mui/material'

/**
 * Avatars of the other people in the story right now. Hovering one shows the chapter they are on.
 *
 * @param collaborators the list from useStoryLive
 * @param chapterTitles chapter titles keyed by id
 */
function StoryPresence({ collaborators, chapterTitles = {} }) {
  if (collaborators.length === 0) {
    return null
  }
  return (
    <AvatarGroup max={5} role="group" aria-label="People in this story right now" className="story-presence">
      {collaborators.map(({ userId, name, color, nodeIds }) => {
        const where = nodeIds.map((id) => chapterTitles[id]).filter(Boolean).join(', ')
        return (
          <Tooltip key={userId} title={where ? `${name} is viewing ${where}` : name}>
            <Avatar alt={name} sx={{ bgcolor: `${color} !important`, color: '#fff !important' }}>
              {name.charAt(0).toUpperCase()}
            </Avatar>
          </Tooltip>
        )
      })}
    </AvatarGroup>
  )
}

export default StoryPresence