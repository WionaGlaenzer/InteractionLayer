const OpenAI = require('openai');
const PROMPTS = require('./prompts');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const LLM_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';

const client = new OpenAI({
  apiKey: OPENAI_API_KEY,
  baseURL: OPENAI_BASE_URL,
});

function callLLM(messages) {
  return client.chat.completions.create({
    model: LLM_MODEL,
    messages: messages,
    temperature: 0.4,
  }).then(resp => resp.choices[0].message.content || '');
}

async function generateGoalSpecification(shortGoal) {
  const messages = [
    {
      role: 'system',
      content: PROMPTS.goalSpecification.system
    },
    {
      role: 'user',
      content: PROMPTS.goalSpecification.user(shortGoal)
    }
  ];

  return await callLLM(messages);
}

// Generate a compact graph summary for efficient context passing
function generateGraphSummary(nodes) {
  if (nodes.length === 0) return 'No nodes yet.';
  
  // Group nodes by their connection patterns
  const nodeTitles = nodes.map(n => `"${n.task_title}" (id: ${n.id})`).join(', ');
  return `Current nodes: ${nodeTitles}. Total: ${nodes.length} nodes.`;
}

async function suggestNodes(goalDescription, existingNodes = [], batchSize = 6) {
  // Use graph summary for larger graphs to save tokens
  const useSummary = existingNodes.length > 10;
  const existingContext = useSummary 
    ? generateGraphSummary(existingNodes)
    : JSON.stringify(
        existingNodes.map(n => ({
          id: n.id,
          title: n.task_title,
          description: n.task_description || ''
        }))
      );

  const messages = [
    {
      role: 'system',
      content: PROMPTS.nodeSuggestions.system
    },
    {
      role: 'user',
      content: PROMPTS.nodeSuggestions.user(goalDescription, existingContext, batchSize)
    }
  ];

  const response = await callLLM(messages);
  
  try {
    // Try to extract JSON from the response (in case LLM adds extra text)
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(response);
  } catch (error) {
    console.error('Error parsing AI response:', error);
    // Fallback: return empty array or basic suggestions
    return [];
  }
}

// Incremental update: takes newly added node and remaining suggestions, returns updated suggestions
async function updateSuggestions(goalDescription, newlyAddedNode, remainingSuggestions, existingNodes = []) {
  // Create a compact summary of the graph structure
  const graphSummary = generateGraphSummary(existingNodes);
  
  const newlyAddedContext = JSON.stringify({
    id: newlyAddedNode.id,
    title: newlyAddedNode.task_title,
    description: newlyAddedNode.task_description || ''
  });

  const remainingContext = JSON.stringify(remainingSuggestions);

  const messages = [
    {
      role: 'system',
      content: PROMPTS.updateSuggestions.system
    },
    {
      role: 'user',
      content: PROMPTS.updateSuggestions.user(
        goalDescription,
        newlyAddedContext,
        remainingContext,
        graphSummary
      )
    }
  ];

  const response = await callLLM(messages);
  
  try {
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(response);
  } catch (error) {
    console.error('Error parsing AI response:', error);
    return remainingSuggestions; // Return original if update fails
  }
}

async function generateTaskDescription(taskTitle, currentDescription, goalDescription, relatedNodes = []) {
  const relatedNodesContext = relatedNodes.length > 0
    ? relatedNodes.map(n => `- "${n.task_title}": ${n.task_description || 'No description'}`).join('\n')
    : '';

  const messages = [
    {
      role: 'system',
      content: PROMPTS.taskDescription.system
    },
    {
      role: 'user',
      content: PROMPTS.taskDescription.user(taskTitle, currentDescription, goalDescription, relatedNodesContext)
    }
  ];

  return await callLLM(messages);
}

module.exports = {
  generateGoalSpecification,
  suggestNodes,
  updateSuggestions,
  generateTaskDescription,
};

