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
      const { goalDescription, newlyAddedNode, remainingSuggestions, treeId } = req.body;
      if (!goalDescription || !newlyAddedNode || !remainingSuggestions) {
        res.status(400).json({ error: 'goalDescription, newlyAddedNode, and remainingSuggestions are required' });
        return;
      }
      
      // Get existing nodes for graph summary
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
      res.status(200).json({ suggestions: updatedSuggestions });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error updating suggestions:', error);
    res.status(500).json({ error: error.message });
  }
};

