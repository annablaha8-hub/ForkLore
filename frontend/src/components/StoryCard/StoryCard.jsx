import { Box, Card, CardActionArea, CardActions, CardContent, Chip, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import './StoryCard.css'

/**
 * Card for one story in a story list. Shows the title, a short line under it, the description and
 * the tags; the whole top of the card is a link. My stories and Discover both use it, so story
 * lists look the same everywhere.
 *
 * @param story the story: id, title, description and tags
 * @param to where the card leads, such as the editor or the reader
 * @param meta the short line under the title, such as the author or the user's role
 * @param footer optional row under the link, such as the story's status and its buttons
 */
function StoryCard({ story, to, meta, footer }) {
  return (
    <Card className="story-card">
      <CardActionArea
        component={RouterLink}
        to={to}
        state={{ title: story.title }}
        className="story-card-link"
      >
        <CardContent className="story-card-content">
          <Typography variant="h6" component="h3" className="story-card-title">
            {story.title}
          </Typography>
          {meta && (
            <Typography variant="caption" className="story-card-meta">
              {meta}
            </Typography>
          )}
          <Typography variant="body2" className="story-card-description">
            {story.description || 'No description yet.'}
          </Typography>
          {story.tags?.length > 0 && (
            <Box className="story-card-tags">
              {story.tags.map((tag) => (
                <Chip key={tag} label={tag} className="story-card-tag" />
              ))}
            </Box>
          )}
        </CardContent>
      </CardActionArea>
      {footer && <CardActions className="story-card-footer">{footer}</CardActions>}
    </Card>
  )
}

export default StoryCard
