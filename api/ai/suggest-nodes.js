const { ensureDbInitialized } = require('../_shared/helpers');
const db = require('../_shared/database');
const ai = require('../_shared/ai');

module.exports = async (req, res) => {
  await ensureDbInitialized();

  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    if (req.method === 'POST') {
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
      res.status(200).json({ suggestions });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error suggesting nodes:', error);
    res.status(500).json({ error: error.message });
  }
};

