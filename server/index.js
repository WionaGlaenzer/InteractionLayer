const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const db = require('./database');
const ai = require('./ai');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// API Routes

// Get all working trees
app.get('/api/trees', async (req, res) => {
  try {
    const trees = await db.getAllTrees();
    res.json(trees);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get a single working tree with its nodes and edges
app.get('/api/trees/:id', async (req, res) => {
  try {
    const tree = await db.getTreeById(req.params.id);
    const nodes = await db.getNodesByTreeId(req.params.id);
    const edges = await db.getEdgesByTreeId(req.params.id);
    res.json({ ...tree, nodes, edges });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new working tree
app.post('/api/trees', async (req, res) => {
  try {
    const { name, goal } = req.body;
    const tree = await db.createTree(name, goal);
    res.json(tree);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update a working tree
app.put('/api/trees/:id', async (req, res) => {
  try {
    const { name, goal } = req.body;
    const tree = await db.updateTree(req.params.id, name, goal);
    res.json(tree);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a working tree
app.delete('/api/trees/:id', async (req, res) => {
  try {
    await db.deleteTree(req.params.id);
    res.json({ message: 'Tree deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all nodes for a tree
app.get('/api/trees/:treeId/nodes', async (req, res) => {
  try {
    const nodes = await db.getNodesByTreeId(req.params.treeId);
    res.json(nodes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new node
app.post('/api/nodes', async (req, res) => {
  try {
    const { tree_id, task_title, task_description, assignee, completion_status, associated_files, is_goal } = req.body;
    const node = await db.createNode(tree_id, task_title, task_description, assignee, completion_status, associated_files, is_goal);
    res.json(node);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update a node
app.put('/api/nodes/:id', async (req, res) => {
  try {
    const { task_title, task_description, assignee, completion_status, associated_files } = req.body;
    const node = await db.updateNode(req.params.id, task_title, task_description, assignee, completion_status, associated_files);
    res.json(node);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a node
app.delete('/api/nodes/:id', async (req, res) => {
  try {
    // Check if it's a goal node - prevent deletion
    const node = await db.getNodeById(req.params.id);
    if (node && node.is_goal) {
      res.status(400).json({ error: 'Cannot delete the goal node' });
      return;
    }
    await db.deleteNode(req.params.id);
    res.json({ message: 'Node deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all edges for a tree
app.get('/api/trees/:treeId/edges', async (req, res) => {
  try {
    const edges = await db.getEdgesByTreeId(req.params.treeId);
    res.json(edges);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new edge (connection between nodes)
app.post('/api/edges', async (req, res) => {
  try {
    const { tree_id, from_node_id, to_node_id } = req.body;
    const edge = await db.createEdge(tree_id, from_node_id, to_node_id);
    res.json(edge);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete an edge
app.delete('/api/edges/:id', async (req, res) => {
  try {
    await db.deleteEdge(req.params.id);
    res.json({ message: 'Edge deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete an edge by node IDs
app.delete('/api/edges', async (req, res) => {
  try {
    const { from_node_id, to_node_id } = req.query;
    await db.deleteEdgeByNodes(parseInt(from_node_id), parseInt(to_node_id));
    res.json({ message: 'Edge deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// AI Assistance endpoints
// Generate goal specification from short description
app.post('/api/ai/generate-goal-spec', async (req, res) => {
  try {
    const { shortGoal } = req.body;
    if (!shortGoal) {
      res.status(400).json({ error: 'shortGoal is required' });
      return;
    }
    const specification = await ai.generateGoalSpecification(shortGoal);
    res.json({ specification });
  } catch (error) {
    console.error('Error generating goal specification:', error);
    res.status(500).json({ error: error.message });
  }
});

// Suggest nodes for a goal
app.post('/api/ai/suggest-nodes', async (req, res) => {
  try {
    const { goalDescription, treeId, batchSize } = req.body;
    if (!goalDescription) {
      res.status(400).json({ error: 'goalDescription is required' });
      return;
    }
    
    // Get existing nodes if treeId is provided
    let existingNodes = [];
    if (treeId) {
      existingNodes = await db.getNodesByTreeId(treeId);
    }
    
    const suggestions = await ai.suggestNodes(goalDescription, existingNodes, batchSize || 6);
    res.json({ suggestions });
  } catch (error) {
    console.error('Error suggesting nodes:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update suggestions incrementally after a node is added
app.post('/api/ai/update-suggestions', async (req, res) => {
  try {
    const { goalDescription, newlyAddedNode, remainingSuggestions, treeId } = req.body;
    if (!goalDescription || !newlyAddedNode || !remainingSuggestions) {
      res.status(400).json({ error: 'goalDescription, newlyAddedNode, and remainingSuggestions are required' });
      return;
    }
    
    // Get existing nodes for graph summary (but we'll use a compact summary)
    let existingNodes = [];
    if (treeId) {
      existingNodes = await db.getNodesByTreeId(treeId);
    }
    
    const updatedSuggestions = await ai.updateSuggestions(
      goalDescription,
      newlyAddedNode,
      remainingSuggestions,
      existingNodes
    );
    res.json({ suggestions: updatedSuggestions });
  } catch (error) {
    console.error('Error updating suggestions:', error);
    res.status(500).json({ error: error.message });
  }
});

// Generate task description for a node
app.post('/api/ai/generate-task-description', async (req, res) => {
  try {
    const { taskTitle, currentDescription, nodeId, treeId } = req.body;
    if (!taskTitle) {
      res.status(400).json({ error: 'taskTitle is required' });
      return;
    }
    
    // Get tree goal and related nodes for context
    let goalDescription = '';
    let relatedNodes = [];
    
    if (treeId) {
      const tree = await db.getTreeById(treeId);
      if (tree) {
        goalDescription = tree.goal || '';
      }
      
      // Get all nodes in the tree (excluding the current node)
      const allNodes = await db.getNodesByTreeId(treeId);
      relatedNodes = allNodes.filter(n => n.id !== nodeId).slice(0, 10); // Limit to 10 for context
    }
    
    const description = await ai.generateTaskDescription(
      taskTitle,
      currentDescription || '',
      goalDescription,
      relatedNodes
    );
    
    res.json({ description });
  } catch (error) {
    console.error('Error generating task description:', error);
    res.status(500).json({ error: error.message });
  }
});

// Initialize database and start server
(async () => {
  try {
    await db.init();
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  }
})();

