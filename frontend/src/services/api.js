const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

// This sets up the API request function with the base URL and default headers so that all
// API requests can be called with this function
async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Invalid username or password.')
    }
    if (response.status === 400) {
      throw new Error('Please enter a username and password.')
    }
    throw new Error(`Request failed with status ${response.status}.`)
  }

  return response.json()
}

// This function calls the login API endpoint with the provided username and password
export function login({ username, password }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}
