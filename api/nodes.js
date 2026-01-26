const { ensureDbInitialized } = require('./_shared/helpers');
const db = require('./_shared/database');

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
      const { tree_id, task_title, task_description, assignee, completion_status, associated_files, is_goal } = req.body;
      if (!tree_id || !task_title) {
        res.status(400).json({ error: 'tree_id and task_title are required' });
        return;
      }
      const node = await db.createNode(
        tree_id,
        task_title,
        task_description,
        assignee,
        completion_status,
        associated_files,
        is_goal
      );
      res.status(201).json(node);
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error in /api/nodes:', error);
    res.status(500).json({ error: error.message });
  }
};

