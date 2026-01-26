import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || '/api';

const api = {
  // Tree operations
  getAllTrees: async () => {
    const response = await axios.get(`${API_BASE_URL}/trees`);
    return response.data;
  },

  getTreeById: async (id) => {
    const response = await axios.get(`${API_BASE_URL}/trees/${id}`);
    return response.data;
  },

  createTree: async (treeData) => {
    const response = await axios.post(`${API_BASE_URL}/trees`, treeData);
    return response.data;
  },

  updateTree: async (id, treeData) => {
    const response = await axios.put(`${API_BASE_URL}/trees/${id}`, treeData);
    return response.data;
  },

  deleteTree: async (id) => {
    const response = await axios.delete(`${API_BASE_URL}/trees/${id}`);
    return response.data;
  },

  // Node operations
  getNodesByTreeId: async (treeId) => {
    const response = await axios.get(`${API_BASE_URL}/trees/${treeId}/nodes`);
    return response.data;
  },

  createNode: async (nodeData) => {
    const response = await axios.post(`${API_BASE_URL}/nodes`, nodeData);
    return response.data;
  },

  updateNode: async (id, nodeData) => {
    const response = await axios.put(`${API_BASE_URL}/nodes/${id}`, nodeData);
    return response.data;
  },

  deleteNode: async (id) => {
    const response = await axios.delete(`${API_BASE_URL}/nodes/${id}`);
    return response.data;
  },

  // Edge operations
  getEdgesByTreeId: async (treeId) => {
    const response = await axios.get(`${API_BASE_URL}/trees/${treeId}/edges`);
    return response.data;
  },

  createEdge: async (edgeData) => {
    const response = await axios.post(`${API_BASE_URL}/edges`, edgeData);
    return response.data;
  },

  deleteEdge: async (id) => {
    const response = await axios.delete(`${API_BASE_URL}/edges/${id}`);
    return response.data;
  },

  deleteEdgeByNodes: async (fromNodeId, toNodeId) => {
    const response = await axios.delete(`${API_BASE_URL}/edges`, {
      params: { from_node_id: fromNodeId, to_node_id: toNodeId }
    });
    return response.data;
  },

  // AI Assistance
  generateGoalSpecification: async (shortGoal) => {
    const response = await axios.post(`${API_BASE_URL}/ai/generate-goal-spec`, {
      shortGoal
    });
    return response.data;
  },

  suggestNodes: async (goalDescription, treeId, batchSize = 6) => {
    const response = await axios.post(`${API_BASE_URL}/ai/suggest-nodes`, {
      goalDescription,
      treeId,
      batchSize
    });
    return response.data;
  },

  updateSuggestions: async (goalDescription, newlyAddedNode, remainingSuggestions, treeId) => {
    const response = await axios.post(`${API_BASE_URL}/ai/update-suggestions`, {
      goalDescription,
      newlyAddedNode,
      remainingSuggestions,
      treeId
    });
    return response.data;
  },

  generateTaskDescription: async (taskTitle, currentDescription, nodeId, treeId) => {
    const response = await axios.post(`${API_BASE_URL}/ai/generate-task-description`, {
      taskTitle,
      currentDescription,
      nodeId,
      treeId
    });
    return response.data;
  }
};

export default api;

