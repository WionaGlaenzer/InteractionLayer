const { ensureDbInitialized } = require('../_shared/helpers');
const db = require('../_shared/database');

module.exports = async (req, res) => {
  await ensureDbInitialized();

  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const { id } = req.query;

  try {
    if (req.method === 'GET') {
      // GET /api/trees/:id - get tree with nodes and edges
      const tree = await db.getTreeById(id);
      if (!tree) {
        res.status(404).json({ error: 'Tree not found' });
        return;
      }
      const nodes = await db.getNodesByTreeId(id);
      const edges = await db.getEdgesByTreeId(id);
      res.status(200).json({ ...tree, nodes, edges });
    } else if (req.method === 'PUT') {
      const { name, goal } = req.body;
      const tree = await db.updateTree(id, name, goal);
      res.status(200).json(tree);
    } else if (req.method === 'DELETE') {
      await db.deleteTree(id);
      res.status(200).json({ message: 'Tree deleted successfully' });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error(`Error in /api/trees/${id}:`, error);
    res.status(500).json({ error: error.message });
  }
};

