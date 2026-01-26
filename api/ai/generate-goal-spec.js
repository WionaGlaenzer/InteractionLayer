const { ensureDbInitialized } = require('../_shared/helpers');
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
      const { shortGoal } = req.body;
      if (!shortGoal) {
        res.status(400).json({ error: 'shortGoal is required' });
        return;
      }
      const specification = await ai.generateGoalSpecification(shortGoal);
      res.status(200).json({ specification });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error generating goal specification:', error);
    res.status(500).json({ error: error.message });
  }
};

