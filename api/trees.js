const { ensureDbInitialized } = require('./_shared/helpers');
const db = require('./_shared/database');

module.exports = async (req, res) => {
  await ensureDbInitialized();

  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    if (req.method === 'GET') {
      const trees = await db.getAllTrees();
      res.status(200).json(trees);
    } else if (req.method === 'POST') {
      const { name, goal } = req.body;
      if (!name || !goal) {
        res.status(400).json({ error: 'name and goal are required' });
        return;
      }
      const tree = await db.createTree(name, goal);
      res.status(201).json(tree);
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error in /api/trees:', error);
    res.status(500).json({ error: error.message });
  }
};

