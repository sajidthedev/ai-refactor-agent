# AI Refactor Agent Dashboard

A modern Vue 3 dashboard for managing repositories and code analyses with the AI Refactor Agent.

## Features

- 🏠 **Dashboard**: Overview of repositories and recent analyses
- 🔗 **Repository Connection**: Connect GitHub and GitLab repositories
- 📊 **Analysis Management**: View, create, and manage code analyses
- 🎨 **Modern UI**: Built with Tailwind CSS and Headless UI
- 📱 **Responsive**: Mobile-friendly design
- ⚡ **Fast**: Powered by Vite and Vue 3 Composition API
- 🗃️ **State Management**: Pinia for reactive state management

## Tech Stack

- **Vue 3** - Progressive JavaScript framework
- **TypeScript** - Type safety and better developer experience
- **Vite** - Fast build tool and development server
- **Pinia** - Vue state management
- **Vue Router** - Client-side routing
- **Tailwind CSS** - Utility-first CSS framework
- **Headless UI** - Unstyled, accessible UI components
- **Heroicons** - Beautiful hand-crafted SVG icons
- **Axios** - HTTP client for API communication

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- AI Refactor Agent server running on port 3000

### Installation

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Set up environment variables:**

   ```bash
   cp env.example .env.local
   ```

   Edit `.env.local` and set your `VITE_SIGNING_SECRET` to match your backend's `SIGNING_SECRET`.

3. **Start the development server:**

   ```bash
   npm run dev
   ```

4. **Open your browser:** Visit [http://localhost:5173](http://localhost:5173)

### Environment Variables

```bash
# Required: API authentication token (must match backend SIGNING_SECRET)
VITE_SIGNING_SECRET=your-32-character-or-longer-secret-key-here

# Optional: API base URL (defaults to /api via Vite proxy)
VITE_API_BASE_URL=http://localhost:3000/api
```

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run type-check` - Run TypeScript type checking
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier

### Project Structure

```
src/
├── components/           # Reusable Vue components
│   └── Navbar.vue       # Navigation component
├── pages/               # Page components
│   ├── Dashboard.vue    # Main dashboard page
│   ├── RepoConnect.vue  # Repository connection page
│   └── Analyses.vue     # Analysis management page
├── stores/              # Pinia stores
│   ├── repository.ts    # Repository state management
│   └── analysis.ts      # Analysis state management
├── services/            # API services
│   └── api.ts          # HTTP client and API methods
├── types/               # TypeScript type definitions
│   └── index.ts        # Shared types
├── router/              # Vue Router configuration
│   └── index.ts        # Route definitions
├── App.vue             # Root component
├── main.ts             # Application entry point
├── style.css           # Global styles and Tailwind
└── env.d.ts            # Environment type definitions
```

## Features Overview

### Dashboard Page (`/`)

- Repository and analysis statistics
- Recent repositories with quick analysis buttons
- Recent analyses with status indicators
- Quick access to connect new repositories

### Repository Connection (`/repos/connect`)

- Support for GitHub and GitLab repositories
- Auto-detection of provider from URL
- Real-time validation and error handling
- Requirements and setup instructions

### Analyses Page (`/analyses`)

- List all analyses across repositories
- Filter by status, repository, and time period
- Real-time status updates for running analyses
- Detailed analysis information and actions
- Progress tracking for running analyses

## API Integration

The dashboard communicates with the AI Refactor Agent API using:

- **Authentication**: Bearer token authentication using `VITE_SIGNING_SECRET`
- **Proxy**: Vite dev server proxies `/api` requests to `localhost:3000`
- **Error Handling**: Comprehensive error handling with user-friendly messages
- **Type Safety**: Full TypeScript support for API responses

### Protected Endpoints

- `GET /api/repos` - List repositories
- `POST /api/repos/connect` - Connect repository
- `GET /api/analyses` - List analyses
- `POST /api/repos/:id/analyses` - Create analysis

### Public Endpoints

- `GET /api/health` - Health check

## Styling

The dashboard uses Tailwind CSS with custom component classes:

- `.btn` - Base button styles
- `.btn-primary` - Primary action buttons
- `.btn-secondary` - Secondary buttons
- `.btn-outline` - Outlined buttons
- `.card` - Card container
- `.input` - Form input fields
- `.label` - Form labels

### Color Scheme

- **Primary**: Blue (`primary-*`) - Actions and links
- **Gray**: Neutral colors for text and backgrounds
- **Green**: Success states and completed items
- **Yellow**: Warning states and running processes
- **Red**: Error states and failed items

## State Management

### Repository Store (`useRepositoryStore`)

- Repository list and current repository
- Connection and fetching methods
- Loading and error states

### Analysis Store (`useAnalysisStore`)

- Analysis list and current analysis
- Create, fetch, and update methods
- Status filtering and real-time updates

## Building for Production

1. **Build the application:**

   ```bash
   npm run build
   ```

2. **Preview the build:**

   ```bash
   npm run preview
   ```

3. **Deploy:**
   - Upload the `dist/` folder to your web server
   - Configure your server to serve `index.html` for all routes (SPA)
   - Set production environment variables

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-feature`
3. Commit your changes: `git commit -am 'Add new feature'`
4. Push to the branch: `git push origin feature/new-feature`
5. Submit a pull request

## License

This project is part of the AI Refactor Agent monorepo and follows the same license terms.
