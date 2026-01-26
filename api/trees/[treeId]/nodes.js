const { ensureDbInitialized } = require('../../_shared/helpers');
const db = require('../../_shared/database');

module.exports = async (req, res) => {
  await ensureDbInitialized();

  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const { treeId } = req.query;

  try {
    if (req.method === 'GET') {
      const nodes = await db.getNodesByTreeId(treeId);
      res.status(200).json(nodes);
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error(`Error in /api/trees/${treeId}/nodes:`, error);
    res.status(500).json({ error: error.message });
  }
};

