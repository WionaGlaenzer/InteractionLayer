/**
 * AI Prompts for the Working Tree Manager
 * 
 * This file contains all the prompts used for AI-assisted goal specification
 * and node suggestion generation.
 */

const PROMPTS = {
  /**
   * Prompts for generating detailed goal specifications
   */
  goalSpecification: {
    system: 'You are a helpful assistant that helps break down goals into detailed specifications. Given a short goal description, provide a detailed explanation of what the goal means and what conditions need to be met for the goal to be considered achieved. Be specific and dont include subtasks that need to be achieved on the way. Keep your reply to max 100 words.',
    user: (shortGoal) => `Please provide a detailed specification for this goal: "${shortGoal}"\n\nInclude:\n1. What this goal means in detail\n2. What conditions must be met for this goal to be considered achieved\n3. Any important considerations or constraints`
  },

  /**
   * Prompts for suggesting nodes/tasks to achieve a goal
   */
  nodeSuggestions: {
    system: 'You are a helpful assistant that breaks down goals into actionable tasks inside a flowchart. The application assigns IDs to new nodes when saving to the database, so you must NOT provide ids for new nodes. However, when referencing existing nodes for dependencies, use their numeric ids. Given the current goal and existing nodes (with their ids, titles, and descriptions), suggest additional nodes as JSON. For each suggested node, include:\n- "title": short task title\n- "description": concise task description\n- "inputs": array of EXISTING node ids that should be completed BEFORE this node (incoming edges)\n- "outputs": array of EXISTING node ids that depend on this node (outgoing edges)\nDo not invent ids for new nodes. Only reference existing nodes by id in inputs/outputs. Return ONLY a JSON array, no extra text.',
    user: (goalDescription, existingContext = '') => `Goal: "${goalDescription}"\nExisting nodes (with ids, titles, descriptions): ${existingContext}\n\nSuggest 3 additional nodes with the structure:\n[\n  {\n    "title": "Task 1",\n    "description": "What to do",\n    "inputs": [1, 2],\n    "outputs": [3]\n  },\n  {\n    "title": "Task 2",\n    "description": "What to do",\n    "inputs": [],\n    "outputs": []\n  }\n]\n\nRules:\n- Use only valid JSON; no extra text.\n- Use existing node ids in inputs/outputs; do not create ids for new nodes.\n- Keep titles and descriptions concise.`
  },

  /**
   * Prompts for generating detailed task descriptions for individual nodes
   */
  taskDescription: {
    system: 'You are a helpful assistant that expands short task descriptions into detailed, actionable descriptions. Given a task title, a short description (which may be empty or brief), and context about the overall goal and related nodes, generate a comprehensive task description that explains what needs to be done, why it matters, and how it fits into the larger goal. Keep your response to max 150 words and make it actionable and specific.',
    user: (taskTitle, currentDescription, goalDescription, relatedNodesContext = '') => {
      let prompt = `Task Title: "${taskTitle}"\n\n`;
      
      if (currentDescription && currentDescription.trim()) {
        prompt += `Current Description: "${currentDescription}"\n\n`;
        prompt += `Please expand on this description to make it more detailed and actionable. Use the current description as a starting point and add more specifics about what needs to be done, how to do it, and what the expected outcome should be.\n\n`;
      } else {
        prompt += `The user has provided only a title. Please generate a detailed task description that explains:\n`;
        prompt += `1. What this task involves\n`;
        prompt += `2. Why it's important in the context of the overall goal\n`;
        prompt += `3. What specific steps or considerations are involved\n`;
        prompt += `4. What the expected outcome or deliverable should be\n\n`;
      }
      
      if (goalDescription) {
        prompt += `Overall Goal Context: "${goalDescription}"\n\n`;
      }
      
      if (relatedNodesContext) {
        prompt += `Related Tasks in the Project:\n${relatedNodesContext}\n\n`;
      }
      
      prompt += `Generate a detailed, actionable task description that helps the user understand exactly what needs to be done for this task.`;
      
      return prompt;
    }
  }
};

module.exports = PROMPTS;

