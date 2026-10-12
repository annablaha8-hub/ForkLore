const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

// This sets up the API request function with the base URL and default headers so that all
// API requests can be called with this function. errorMessages maps an HTTP status to the message
// shown to the user when the server responds with that status.
async function request(path, options = {}, errorMessages = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (!response.ok) {
    throw new Error(
      errorMessages[response.status] ?? `Request failed with status ${response.status}.`,
    )
  }

  return response.json()
}

// This function calls the login API endpoint with the provided username and password
export function login({ username, password }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  }, {
    400: 'Please enter a username and password.',
    401: 'Invalid username or password.',
  })
}

// This function gets every story the user owns or collaborates on
export function getStories(userId) {
  return request(`/api/users/${userId}/stories`, {}, {
    404: 'User not found.',
  })
}

// This function creates a draft story owned by the user and returns the new story
export function createStory(userId, { title, description, visibility }) {
  return request(`/api/users/${userId}/stories`, {
    method: 'POST',
    body: JSON.stringify({ title, description, visibility }),
  }, {
    400: 'Please enter a title of at most 1000 characters.',
    404: 'User not found.',
  })
}
