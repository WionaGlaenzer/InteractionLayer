# Working Tree Manager

A web application for creating and managing working trees to reach goals, with task nodes that can be assigned to AI agents or humans.

## Features

- Create and manage multiple working trees
- **Goal-first structure**: When a tree is created, a goal node is automatically created
- **Graph structure**: Trees use a graph structure where nodes can have multiple inputs and multiple outputs
  - Each node can be an input to multiple other nodes (e.g., a recipe is needed for both getting ingredients and getting the correct pan)
  - Each node can require multiple inputs (e.g., making a cake requires recipe, ingredients, and a pan)
- Build complex dependency graphs with many-to-many relationships
- Each node (task) includes:
  - Title
  - Task description
  - Assignee (AI agent or human)
  - Completion status (pending, in_progress, completed)
  - Associated files
  - Input connections (nodes required for this node)
  - Output connections (nodes that use this node as input)
- SQLite database with edges table for relationship management
- React-based graphical user interface

## Project Structure

```
InteractionLayer/
├── client/          # React frontend
│   ├── src/
│   │   ├── components/
│   │   ├── services/
│   │   └── App.js
│   └── package.json
├── server/          # Express backend
│   ├── index.js     # API server
│   ├── database.js  # Database operations
│   └── package.json
└── package.json     # Root package.json
```

## Database Schema

### working_trees
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT)
- `description` (TEXT)
- `goal` (TEXT)
- `created_at` (DATETIME)
- `updated_at` (DATETIME)

### nodes
- `id` (INTEGER PRIMARY KEY)
- `tree_id` (INTEGER, FOREIGN KEY)
- `parent_id` (INTEGER, FOREIGN KEY, nullable) - Legacy field, relationships now use edges
- `task_title` (TEXT)
- `task_description` (TEXT)
- `assignee` (TEXT)
- `completion_status` (TEXT, default: 'pending')
- `associated_files` (TEXT, JSON array)
- `is_goal` (INTEGER, 0 or 1) - Marks the goal node (root of the tree)
- `created_at` (DATETIME)
- `updated_at` (DATETIME)

### edges
- `id` (INTEGER PRIMARY KEY)
- `tree_id` (INTEGER, FOREIGN KEY)
- `from_node_id` (INTEGER, FOREIGN KEY) - The input node
- `to_node_id` (INTEGER, FOREIGN KEY) - The node that requires this input
- `created_at` (DATETIME)
- UNIQUE constraint on (from_node_id, to_node_id) - Prevents duplicate edges

## Setup

1. Install dependencies:
```bash
npm run install-all
```

2. Start the development servers:
```bash
npm run dev
```

This will start:
- Backend server on http://localhost:5000
- Frontend React app on http://localhost:3000

## API Endpoints

### Trees
- `GET /api/trees` - Get all trees
- `GET /api/trees/:id` - Get tree by ID with nodes
- `POST /api/trees` - Create new tree
- `PUT /api/trees/:id` - Update tree
- `DELETE /api/trees/:id` - Delete tree

### Nodes
- `GET /api/trees/:treeId/nodes` - Get all nodes for a tree
- `POST /api/nodes` - Create new node
- `PUT /api/nodes/:id` - Update node
- `DELETE /api/nodes/:id` - Delete node

### Edges
- `GET /api/trees/:treeId/edges` - Get all edges for a tree
- `POST /api/edges` - Create new edge (connect two nodes)
- `DELETE /api/edges/:id` - Delete edge by ID
- `DELETE /api/edges?from_node_id=X&to_node_id=Y` - Delete edge by node IDs

## Usage

1. Create a new working tree by clicking "Create New Tree"
   - Enter a name, description, and goal
   - A goal node is automatically created with your goal text
2. Add input nodes to any node:
   - Click the "+" button to create a new input node
   - Click the "🔗" button to connect an existing node as an input
3. Build complex dependency graphs:
   - A single node can be an input to multiple nodes (e.g., recipe → ingredients, recipe → pan)
   - A node can require multiple inputs (e.g., cake ← recipe, ingredients, pan)
4. View connections:
   - Each node shows its inputs (required nodes) and outputs (nodes that use it)
   - Remove connections by clicking the "×" on input tags
5. Edit nodes to update task details, assignees, and status
6. Track progress through the completion status
7. The goal node cannot be deleted (it's the root of the tree)

## Future Enhancements

- AI agent integration to automatically work through tasks
- File upload and storage
- More advanced tree visualization
- Task dependencies and ordering
- Collaboration features

