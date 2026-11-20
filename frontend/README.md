# Story Frontend

This is the frontend for our branching story application. It is built with React and Vite, with routing support through React Router and linting configured with ESLint.

## Features

- React application setup with Vite
- Client-side routing with React Router
- Starter project structure for future story pages and UI components
- Basic linting and production build support

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   cd frontend && npm install @hocuspocus/provider@^3.4.4
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Build the app for production:
   ```bash
   npm run build
   ```

4. Preview the production build locally:
   ```bash
   npm run preview
   ```

5. Run lint checks:
   ```bash
   npm run lint
   ```

6. Run tests 
   ```bash
   npm test
   ```

## Project Structure

- `src/` - application source code
- `src/components/` - reusable UI components
   - `Login` - Login page
   - `Menu App Bar` - App Bar for every page
- `src/App.jsx` - main application component
- `src/main.jsx` - app entry point
- `src/auth` - authorization context 
- `src/services` - services like api service
- `public/` - static assets
- `vite.config.js` - Vite configuration

## Notes

This is a starter frontend app and will be expanded as the project grows to include story pages, navigation, and application logic.