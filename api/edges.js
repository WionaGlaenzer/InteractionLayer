const { ensureDbInitialized } = require('./_shared/helpers');
const db = require('./_shared/database');

module.exports = async (req, res) => {
  await ensureDbInitialized();

  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    if (req.method === 'POST') {
      const { tree_id, from_node_id, to_node_id } = req.body;
      if (!tree_id || !from_node_id || !to_node_id) {
        res.status(400).json({ error: 'tree_id, from_node_id, and to_node_id are required' });
        return;
      }
      const edge = await db.createEdge(tree_id, from_node_id, to_node_id);
      res.status(201).json(edge);
    } else if (req.method === 'DELETE') {
      const { from_node_id, to_node_id } = req.query;
      if (!from_node_id || !to_node_id) {
        res.status(400).json({ error: 'from_node_id and to_node_id are required' });
        return;
      }
      await db.deleteEdgeByNodes(parseInt(from_node_id), parseInt(to_node_id));
      res.status(200).json({ message: 'Edge deleted successfully' });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error in /api/edges:', error);
    res.status(500).json({ error: error.message });
  }
};

