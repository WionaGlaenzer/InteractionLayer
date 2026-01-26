# Vercel Deployment Guide

This guide explains the changes made to deploy your application on Vercel and what you need to do.

## Changes Made

### 1. Created `vercel.json` Configuration
- Configured the build process for the React frontend
- Set up routing for API endpoints and static files
- Configured serverless functions for the API routes

### 2. Converted Express Server to Serverless Functions
- Created `api/` directory structure with individual route handlers
- Each Express route is now a separate serverless function:
  - `api/trees.js` - GET, POST /api/trees
  - `api/trees/[id].js` - GET, PUT, DELETE /api/trees/:id
  - `api/nodes.js` - POST /api/nodes
  - `api/nodes/[id].js` - PUT, DELETE /api/nodes/:id
  - `api/edges.js` - POST, DELETE /api/edges
  - `api/edges/[id].js` - DELETE /api/edges/:id
  - `api/ai/*.js` - All AI endpoints

### 3. Updated Database Configuration
- Modified database to use `/tmp` directory for SQLite in serverless environments
- This allows the database to persist during function execution

### 4. Updated Client API Configuration
- Changed API base URL from `http://localhost:5000/api` to `/api` (relative path)
- This allows the frontend to work with the same domain in production

## Important Limitations

### ⚠️ SQLite Database Persistence

**CRITICAL**: SQLite databases in Vercel serverless functions have significant limitations:

1. **Ephemeral Storage**: The `/tmp` directory is cleared between deployments
2. **No Persistence**: Data will be lost when:
   - Functions are cold-started (after inactivity)
   - New deployments occur
   - Functions are scaled/recycled

### Recommended Solutions

For production use, consider migrating to:
- **Vercel Postgres** (recommended for Vercel)
- **PlanetScale** (MySQL-compatible)
- **Supabase** (PostgreSQL)
- **MongoDB Atlas**
- **Any other managed database service**

## Deployment Steps

### 1. Install Vercel CLI (if not already installed)
```bash
npm install -g vercel
```

### 2. Set Environment Variables

In your Vercel project dashboard, add these environment variables:
- `OPENAI_API_KEY` - Your OpenAI API key
- `OPENAI_BASE_URL` - (Optional) Custom OpenAI API base URL
- `LLM_MODEL` - (Optional) LLM model to use (default: gpt-4o-mini)

### 3. Deploy to Vercel

#### Option A: Using Vercel CLI
```bash
# Login to Vercel
vercel login

# Deploy (follow prompts)
vercel

# For production deployment
vercel --prod
```

#### Option B: Using GitHub Integration
1. Push your code to GitHub
2. Import your repository in Vercel dashboard
3. Vercel will automatically detect the configuration and deploy

### 4. Configure Build Settings

Vercel should automatically detect:
- **Root Directory**: Leave as root (`.`)
- **Build Command**: `cd client && npm install && npm run build`
- **Output Directory**: `client/build`
- **Install Command**: (Auto-detected)

### 5. Verify Deployment

After deployment:
1. Check that all API routes are accessible
2. Test creating a tree and nodes
3. Verify AI endpoints are working

## Project Structure

```
.
├── api/                    # Serverless functions
│   ├── _shared/           # Shared modules (database, AI, prompts)
│   ├── trees.js           # Trees endpoints
│   ├── trees/
│   │   └── [id].js        # Individual tree endpoints
│   ├── nodes.js           # Nodes endpoints
│   ├── nodes/
│   │   └── [id].js        # Individual node endpoints
│   ├── edges.js           # Edges endpoints
│   ├── edges/
│   │   └── [id].js        # Individual edge endpoints
│   └── ai/                # AI endpoints
├── client/                # React frontend
├── server/                # Original Express server (not used in Vercel)
├── vercel.json            # Vercel configuration
└── .vercelignore          # Files to ignore during deployment
```

## Testing Locally with Vercel

You can test the serverless functions locally:

```bash
# Install Vercel CLI
npm install -g vercel

# Run development server
vercel dev
```

This will:
- Start a local server
- Simulate serverless functions
- Allow you to test the full application locally

## Troubleshooting

### Database Issues
- If you see database errors, ensure the `/tmp` directory is writable
- Remember that data won't persist between deployments

### API Routes Not Working
- Check that all files in `api/` directory are properly exported
- Verify CORS headers are set correctly
- Check Vercel function logs in the dashboard

### Build Failures
- Ensure all dependencies are listed in `package.json` files
- Check that the build command works locally: `cd client && npm run build`
- Review build logs in Vercel dashboard

## Next Steps

1. **Migrate Database**: Consider migrating from SQLite to a managed database service
2. **Environment Variables**: Set up all required environment variables in Vercel
3. **Custom Domain**: Configure a custom domain in Vercel dashboard
4. **Monitoring**: Set up error tracking and monitoring

## Notes

- The original Express server in `server/` is preserved but not used in Vercel deployment
- You can still run the app locally using `npm run dev` (uses Express server)
- For production, Vercel will use the serverless functions in `api/`

