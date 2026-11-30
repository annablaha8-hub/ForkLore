import { Box, Card, CardActionArea, CardContent, Chip, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'

import '../Home/Home.css'

/**
 * Card for one public story on the discovery page. Shows the title, description, owner and tags.
 * The whole card is a link that opens the story in the story viewer.
 *
 * @param story a story card from the server: id, title, description, ownerUsername and tags
 */
function StoryCard({ story }) {
  return (
    <Card variant="outlined" className="story-card story-card-published">
      <CardActionArea
        component={RouterLink}
        to={`/stories/${story.id}/read`}
        state={{ title: story.title }}
      >
        <CardContent className="story-card-content">
          <Typography variant="h6" component="h3" className="story-card-title">
            {story.title}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {`by ${story.ownerUsername}`}
          </Typography>
          <Typography color="text.secondary" className="story-card-description">
            {story.description || 'No description yet.'}
          </Typography>
          {story.tags?.length > 0 && (
            <Box className="story-card-tags">
              {story.tags.map((tag) => (
                <Chip key={tag} size="small" variant="outlined" label={tag} />
              ))}
            </Box>
          )}
        </CardContent>
      </CardActionArea>
    </Card>
  )
}

export default StoryCard
