# Nirvana - AutoPilot AI Agent

Nirvana is a multi-agent AI system powered by ASI-1 API that autonomously executes real-life user tasks by breaking them into steps, reasoning through them, and performing actions like searching, comparing, and communicating results.

## Features

- **Natural Language Task Input**: Simply describe what you need done
- **ASI-1 Powered Planning**: Intelligent task decomposition using ASI-1 reasoning
- **Multi-Agent System**:
  - 🔍 Search Agent - Searches web, databases, and APIs
  - 📊 Comparison Agent - Analyzes and ranks options
  - ✉️ Action Agent - Executes actions (emails, messages, etc.)
  - 🎯 Orchestrator Agent - Coordinates all agents
- **Real-time Progress**: Watch your task execute step by step
- **Decision Engine**: Get ranked recommendations, not just options

## Tech Stack

- **Frontend**: Next.js 14, React 18, Tailwind CSS, Framer Motion
- **Backend**: Node.js, Express, TypeScript
- **Database**: MongoDB
- **AI**: ASI-1 API
- **Real-time**: Socket.IO

## Quick Start

### Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- ASI-1 API Key

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/nirvana.git
cd nirvana
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` and add your API keys:
```env
ASI1_API_KEY=your_asi1_api_key_here
MONGODB_URI=mongodb://localhost:27017/nirvana
```

4. Start development servers:
```bash
npm run dev
```

This starts both:
- Backend: http://localhost:3001
- Frontend: http://localhost:3000
- API Docs: http://localhost:3001/api/docs

## Project Structure

```
nirvana/
├── apps/
│   ├── backend/           # Express.js backend
│   │   └── src/
│   │       ├── agents/    # Multi-agent system
│   │       ├── config/    # Configuration
│   │       ├── controllers/
│   │       ├── middleware/
│   │       ├── models/    # MongoDB models
│   │       ├── routes/    # API routes
│   │       ├── services/  # ASI-1 integration
│   │       └── utils/
│   └── frontend/          # Next.js frontend
│       └── src/
│           ├── app/       # Next.js app router
│           ├── components/# React components
│           ├── hooks/     # Custom hooks
│           ├── lib/       # Utilities
│           └── store/     # Zustand store
├── packages/              # Shared packages
├── .env.example
└── package.json
```

## API Endpoints

### Tasks

- `POST /api/tasks` - Create a new task
- `GET /api/tasks` - Get all tasks
- `GET /api/tasks/:id` - Get task by ID
- `POST /api/tasks/:id/cancel` - Cancel a task
- `GET /api/tasks/:id/logs` - Get task execution logs

### Authentication

- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

## Agent System

### Orchestrator Agent
The brain of Nirvana. Uses ASI-1 to:
- Break tasks into structured steps
- Determine which agents to use
- Coordinate execution flow
- Handle dependencies between steps

### Search Agent
Finds information from:
- Web searches (via Serper API)
- Local databases
- External APIs

### Comparison Agent
Analyzes and ranks options based on:
- User-defined criteria
- ASI-1 reasoning
- Weighted scoring

### Action Agent
Executes actions:
- Generate emails/messages
- Create notifications
- Make API calls
- Generate reports

## Example Tasks

1. **Find a PG in Bangalore**
   - Search Agent finds options
   - Comparison Agent ranks by price, amenities
   - Action Agent generates inquiry message

2. **Compare laptops under 80k**
   - Search Agent finds products
   - Comparison Agent analyzes specs
   - Decision Engine recommends best value

3. **Plan a weekend trip**
   - Search Agent finds destinations
   - Comparison Agent evaluates options
   - Action Agent creates itinerary

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `ASI1_API_KEY` | ASI-1 API Key | Yes |
| `ASI1_API_ENDPOINT` | ASI-1 API Endpoint | No |
| `MONGODB_URI` | MongoDB connection string | Yes |
| `JWT_SECRET` | JWT signing secret | Yes |
| `PORT` | Backend port (default: 3001) | No |
| `SERPER_API_KEY` | Serper API for web search | No |

## Development

### Backend Development
```bash
npm run dev:backend
```

### Frontend Development
```bash
npm run dev:frontend
```

### Run Tests
```bash
npm test
```

### Build for Production
```bash
npm run build
```

## Architecture

```
User Input
    │
    ▼
┌─────────────────┐
│  ASI-1 Planning │  ← Task decomposition
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  Orchestrator   │  ← Coordinates agents
└─────────────────┘
    │
    ├──────┬──────┐
    ▼      ▼      ▼
┌──────┐┌──────┐┌──────┐
│Search││Compare││Action│
└──────┘└──────┘└──────┘
    │      │      │
    └──────┴──────┘
           │
           ▼
┌─────────────────┐
│  Final Result   │
└─────────────────┘
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and feature requests, please use GitHub Issues.
