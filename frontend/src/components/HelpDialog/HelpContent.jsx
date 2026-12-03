import { Box, Typography } from '@mui/material'

/* A component that displays help content for a page. It has an introduction 
 * and sections with headings and items.
 */
function HelpContent({ content }) {
  return (
    <Box className="help-content">
      <Typography variant="body2" sx={{ mb: 2 }}>
        {content.intro}
      </Typography>
      {content.sections.map(({ heading, items }) => (
        <Box component="section" key={heading} sx={{ mb: 2 }}>
          <Typography variant="subtitle2" component="h3" sx={{ mb: 0.5 }}>
            {heading}
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {items.map((item) => (
              <li key={item}>
                <Typography variant="body2">{item}</Typography>
              </li>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  )
}

export default HelpContent
