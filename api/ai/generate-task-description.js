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
      
      res.status(200).json({ description });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error generating task description:', error);
    res.status(500).json({ error: error.message });
  }
};

