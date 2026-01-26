const { ensureDbInitialized } = require('../_shared/helpers');
const db = require('../_shared/database');

module.exports = async (req, res) => {
  await ensureDbInitialized();

  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const { id } = req.query;

  try {
    if (req.method === 'PUT') {
      const { task_title, task_description, assignee, completion_status, associated_files } = req.body;
      const node = await db.updateNode(id, task_title, task_description, assignee, completion_status, associated_files);
      res.status(200).json(node);
    } else if (req.method === 'DELETE') {
      // Check if it's a goal node - prevent deletion
      const node = await db.getNodeById(id);
      if (node && node.is_goal) {
        res.status(400).json({ error: 'Cannot delete the goal node' });
        return;
      }
      await db.deleteNode(id);
      res.status(200).json({ message: 'Node deleted successfully' });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error(`Error in /api/nodes/${id}:`, error);
    res.status(500).json({ error: error.message });
  }
};

