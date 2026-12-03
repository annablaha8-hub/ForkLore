import HelpOutlineIcon from '@mui/icons-material/HelpOutlineOutlined'
import Button from '@mui/material/Button'

/*
 * A button that displays a help icon and text.
 */
function HelpButton({ onClick }) {
  return (
    <Button
      type="button"
      variant="outlined"
      size="small"
      aria-label="Help"
      onClick={onClick}
      startIcon={<HelpOutlineIcon />}
    >
      Help
    </Button>
  )
}

export default HelpButton
