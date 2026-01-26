import React, { useState, useEffect } from 'react';
import './TreeView.css';
import NodeItem from './NodeItem';
import FlowChartView from './FlowChartView';
import AISuggestionsPanel from './AISuggestionsPanel';
import api from '../services/api';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';
import { cn } from '../lib/utils';

function TreeView({ tree, onTreeUpdate }) {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [showAddNode, setShowAddNode] = useState(false);
  const [editingNode, setEditingNode] = useState(null);
  const [connectingNode, setConnectingNode] = useState(null);
  const [panelWidth, setPanelWidth] = useState(() => {
    const saved = localStorage.getItem('editPanelWidth');
    return saved ? parseInt(saved, 10) : 600;
  });
  const [isResizing, setIsResizing] = useState(false);
  const [deleteNodeDialogOpen, setDeleteNodeDialogOpen] = useState(false);
  const [nodeToDelete, setNodeToDelete] = useState(null);
  const [deleteEdgeDialogOpen, setDeleteEdgeDialogOpen] = useState(false);
  const [edgeToDelete, setEdgeToDelete] = useState(null);
  const [showAIPanel, setShowAIPanel] = useState(false);

  useEffect(() => {
    loadTreeData();
  }, [tree]);

  const loadTreeData = async () => {
    try {
      const treeData = await api.getTreeById(tree.id);
      setNodes(treeData.nodes || []);
      setEdges(treeData.edges || []);
    } catch (error) {
      console.error('Error loading tree data:', error);
    }
  };

  const handleCreateNode = async (nodeData) => {
    try {
      const { inputs = [], outputs = [], ...rest } = nodeData || {};
      const resolveNodeReference = (ref) => {
        if (ref === null || ref === undefined) return null;
        const numericId = Number(ref);
        if (!Number.isNaN(numericId)) {
          return nodes.find((n) => n.id === numericId) || null;
        }
        if (typeof ref === 'string') {
          const normalized = ref.trim();
          if (!normalized) return null;
          const numericFromString = Number(normalized);
          if (!Number.isNaN(numericFromString)) {
            return nodes.find((n) => n.id === numericFromString) || null;
          }
        }
        return null;
      };

      const newNode = await api.createNode({
        ...rest,
        tree_id: tree.id
      });
      
      // If parentId is provided, create an edge
      if (rest.parent_id) {
        await api.createEdge({
          tree_id: tree.id,
          from_node_id: newNode.id,
          to_node_id: rest.parent_id
        });
      }

      // Add edges from suggested inputs (input -> new node)
      const inputEdges = (inputs || []).map((inputRef) => {
        const existing = resolveNodeReference(inputRef);
        if (!existing) return null;
        return api.createEdge({
          tree_id: tree.id,
          from_node_id: existing.id,
          to_node_id: newNode.id
        });
      }).filter(Boolean);

      // Add edges to suggested outputs (new node -> output)
      const outputEdges = (outputs || []).map((outputRef) => {
        const existing = resolveNodeReference(outputRef);
        if (!existing) return null;
        return api.createEdge({
          tree_id: tree.id,
          from_node_id: newNode.id,
          to_node_id: existing.id
        });
      }).filter(Boolean);

      if (inputEdges.length > 0) {
        await Promise.all(inputEdges);
      }
      if (outputEdges.length > 0) {
        await Promise.all(outputEdges);
      }
      
      await loadTreeData();
      // Select the newly created node for editing
      setEditingNode(newNode.id);
      setShowAddNode(false);
      return newNode; // Return the created node for incremental suggestion updates
    } catch (error) {
      console.error('Error creating node:', error);
      throw error; // Re-throw so caller can handle it
    }
  };

  const handleAddNodeClick = (toNodeId) => {
    // If toNodeId is provided, use it; otherwise, use the currently editing node if available
    const targetNodeId = toNodeId || editingNode || null;
    
    // Create a node immediately with default values
    const defaultNodeData = {
      task_title: 'New Node',
      task_description: '',
      assignee: '',
      completion_status: 'pending',
      associated_files: [],
      parent_id: targetNodeId
    };
    handleCreateNode(defaultNodeData);
  };

  const handleUpdateNode = async (nodeId, nodeData) => {
    try {
      const node = nodes.find(n => n.id === nodeId);
      await api.updateNode(nodeId, nodeData);
      
      // If updating the goal node's task_description, also sync the tree's goal (tree-level goal description)
      if (node && node.is_goal && nodeData.task_description !== undefined) {
        try {
          await api.updateTree(tree.id, {
            name: tree.name,
            goal: nodeData.task_description
          });
        } catch (error) {
          console.error('Error syncing tree goal:', error);
        }
      }
      
      await loadTreeData();
      // Keep the node selected for continued editing
      setEditingNode(nodeId);
    } catch (error) {
      console.error('Error updating node:', error);
    }
  };

  const handleDeleteNode = async (nodeId) => {
    try {
      const node = nodes.find(n => n.id === nodeId);
      if (node && node.is_goal) {
        return; // Will be handled by the dialog
      }
      await api.deleteNode(nodeId);
      await loadTreeData();
      setEditingNode(null);
    } catch (error) {
      if (error.response && error.response.status === 400) {
        alert(error.response.data.error || 'Cannot delete this node');
      } else {
        console.error('Error deleting node:', error);
      }
    }
  };

  const handleDeleteNodeClick = (nodeId) => {
    const node = nodes.find(n => n.id === nodeId);
    if (node && node.is_goal) {
      alert('Cannot delete the goal node. The goal node is the root of the tree.');
      return;
    }
    setNodeToDelete(nodeId);
    setDeleteNodeDialogOpen(true);
  };

  const handleDeleteNodeConfirm = () => {
    if (nodeToDelete) {
      handleDeleteNode(nodeToDelete);
      setNodeToDelete(null);
    }
    setDeleteNodeDialogOpen(false);
  };

  const handleCreateEdge = async (fromNodeId, toNodeId) => {
    try {
      await api.createEdge({
        tree_id: tree.id,
        from_node_id: fromNodeId,
        to_node_id: toNodeId
      });
      await loadTreeData();
      setConnectingNode(null);
    } catch (error) {
      if (error.response) {
        alert(error.response.data.error || 'Cannot create edge');
      } else {
        console.error('Error creating edge:', error);
      }
    }
  };

  const handleDeleteEdge = async (fromNodeId, toNodeId) => {
    try {
      await api.deleteEdgeByNodes(fromNodeId, toNodeId);
      await loadTreeData();
    } catch (error) {
      console.error('Error deleting edge:', error);
    }
  };

  // Build graph structure from nodes and edges
  // Edges: from_node_id -> to_node_id means "from_node is an input to to_node"
  const buildGraph = (nodes, edges) => {
    const nodeMap = {};
    let goalNode = null;

    // First pass: create map of all nodes with input/output arrays
    nodes.forEach(node => {
      nodeMap[node.id] = {
        ...node,
        inputs: [],  // Nodes that are inputs to this node
        outputs: []  // Nodes that this node is an input to
      };
      if (node.is_goal) {
        goalNode = nodeMap[node.id];
      }
    });

    // Second pass: build graph structure from edges
    edges.forEach(edge => {
      const fromNode = nodeMap[edge.from_node_id];
      const toNode = nodeMap[edge.to_node_id];
      if (fromNode && toNode) {
        // fromNode is an input to toNode
        toNode.inputs.push(fromNode);
        fromNode.outputs.push(toNode);
      }
    });

    return { goalNode, nodeMap };
  };

  const { goalNode, nodeMap } = buildGraph(nodes, edges);

  // Prepare nodes with inputs/outputs for flowchart
  const nodesWithConnections = nodes.map(node => ({
    ...node,
    inputs: nodeMap[node.id]?.inputs || [],
    outputs: nodeMap[node.id]?.outputs || [],
  }));

  const handleNodeClick = (nodeId) => {
    setEditingNode(nodeId);
    setShowAIPanel(false);
  };

  const handleEdgeClick = (fromNodeId, toNodeId) => {
    setEdgeToDelete({ fromNodeId, toNodeId });
    setDeleteEdgeDialogOpen(true);
  };

  const handleDeleteEdgeConfirm = () => {
    if (edgeToDelete) {
      handleDeleteEdge(edgeToDelete.fromNodeId, edgeToDelete.toNodeId);
      setEdgeToDelete(null);
    }
    setDeleteEdgeDialogOpen(false);
  };

  const handlePaneClick = () => {
    setEditingNode(null);
    setConnectingNode(null);
  };

  const handleConnect = async (fromNodeId, toNodeId) => {
    // Prevent connecting a node to itself
    if (fromNodeId === toNodeId) {
      return;
    }
    await handleCreateEdge(fromNodeId, toNodeId);
  };

  const handleMouseDown = (e) => {
    setIsResizing(true);
    e.preventDefault();
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing) return;
      
      const newWidth = window.innerWidth - e.clientX;
      const minWidth = 300;
      const maxWidth = window.innerWidth * 0.7;
      
      if (newWidth >= minWidth && newWidth <= maxWidth) {
        setPanelWidth(newWidth);
        localStorage.setItem('editPanelWidth', newWidth.toString());
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const renderNode = (node) => {
    const isEditing = editingNode === node.id;
    const isConnecting = connectingNode === node.id;
    
    return (
      <div key={node.id} className="node-wrapper">
        <NodeItem
          node={node}
          isEditing={isEditing}
          isConnecting={isConnecting}
          inputs={node.inputs || []}
          outputs={node.outputs || []}
          allNodes={nodes.filter(n => n.id !== node.id)}
          treeId={tree.id}
          onEdit={() => setEditingNode(node.id)}
          onCancelEdit={() => setEditingNode(null)}
          onUpdate={(data) => handleUpdateNode(node.id, data)}
          onDelete={() => handleDeleteNodeClick(node.id)}
          onAddInput={() => setShowAddNode({ toNodeId: node.id })}
          onConnect={() => setConnectingNode(node.id)}
          onCancelConnect={() => setConnectingNode(null)}
          onConnectTo={(toNodeId) => {
            handleCreateEdge(node.id, toNodeId);
          }}
          onRemoveConnection={(fromNodeId, toNodeId) => {
            handleDeleteEdge(fromNodeId, toNodeId);
          }}
        />
      </div>
    );
  };

  return (
    <div className="h-full w-full flex flex-col">
      {!goalNode ? (
        <div className="flex items-center justify-center h-full">
          <p className="text-muted-foreground">Loading tree...</p>
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden min-h-0 relative">
          <div className="flex-1 min-w-0 flex flex-col min-h-0">
            <div className="flex-1 min-h-0 relative">
              <FlowChartView
                nodes={nodesWithConnections}
                edges={edges}
                onNodeClick={handleNodeClick}
                onEdgeClick={handleEdgeClick}
                onPaneClick={handlePaneClick}
                connectingFrom={connectingNode}
                onConnect={handleConnect}
                treeGoal={tree.goal}
                treeName={tree.name}
                onPaneRightClick={(event) => {
                  // Right-click on canvas to add node
                  handleAddNodeClick();
                }}
              />
              <div className="absolute top-4 right-4 z-10 flex gap-2">
                <Button 
                  onClick={() => {
                    setShowAIPanel(!showAIPanel);
                    setEditingNode(null);
                  }}
                  variant={showAIPanel ? "default" : "outline"}
                  title="AI Assistant"
                  className="shadow-lg"
                >
                  🤖 AI
                </Button>
                <Button 
                  onClick={() => {
                    handleAddNodeClick();
                    setShowAIPanel(false);
                  }}
                  title="Add New Node"
                  className="shadow-lg"
                >
                  ➕ Add Node
                </Button>
              </div>
              <p className="absolute bottom-4 left-4 text-xs text-muted-foreground bg-card/80 px-2 py-1 rounded z-10 pointer-events-none">
                Click nodes to edit • Click edges to delete • Drag to connect • Right-click canvas to add node
              </p>
            </div>
          </div>
          
          {(editingNode || showAIPanel) && (
            <div 
              className={cn(
                "w-1 bg-border cursor-col-resize hover:bg-primary/50 transition-colors",
                isResizing && "bg-primary"
              )}
              onMouseDown={handleMouseDown}
            />
          )}
          
          <div 
            className="bg-card border-l h-full overflow-hidden flex flex-col transition-all duration-300 ease-in-out"
            style={{ 
              width: (editingNode || showAIPanel) ? `${panelWidth}px` : '0px',
              minWidth: (editingNode || showAIPanel) ? `${panelWidth}px` : '0px',
              maxWidth: (editingNode || showAIPanel) ? `${panelWidth}px` : '0px',
              borderLeft: (editingNode || showAIPanel) ? undefined : 'none',
              opacity: (editingNode || showAIPanel) ? 1 : 0
            }}
          >
            {showAIPanel ? (
              <div className="h-full w-full overflow-hidden flex flex-col" style={{ minHeight: 0, maxHeight: '100%' }}>
                <AISuggestionsPanel
                tree={tree}
                goalNode={goalNode}
                onAddNode={handleCreateNode}
                onUpdateGoal={async (detailedGoal) => {
                  try {
                    await api.updateTree(tree.id, {
                      name: tree.name,
                      goal: detailedGoal
                    });
                    await loadTreeData();
                  } catch (error) {
                    console.error('Error updating goal:', error);
                  }
                }}
                onUpdateGoalNode={async (nodeId, nodeData) => {
                  try {
                    await handleUpdateNode(nodeId, nodeData);
                  } catch (error) {
                    console.error('Error updating goal node:', error);
                  }
                }}
                onClose={() => setShowAIPanel(false)}
              />
              </div>
            ) : editingNode ? (
              <div className="h-full overflow-hidden flex flex-col">
                <div className="flex-1 overflow-y-auto min-h-0">
                  {(() => {
                    const nodeToEdit = nodesWithConnections.find(n => n.id === editingNode);
                    if (!nodeToEdit) return null;
                    return (
                      <NodeItem
                        node={nodeToEdit}
                        isEditing={true}
                        inputs={nodeToEdit.inputs || []}
                        outputs={nodeToEdit.outputs || []}
                        allNodes={nodes.filter(n => n.id !== nodeToEdit.id)}
                        treeId={tree.id}
                        onEdit={() => {}}
                        onCancelEdit={() => setEditingNode(null)}
                        onUpdate={(data) => {
                          handleUpdateNode(nodeToEdit.id, data);
                        }}
                        onDelete={() => handleDeleteNodeClick(nodeToEdit.id)}
                        onAddInput={() => handleAddNodeClick(nodeToEdit.id)}
                        onConnect={() => setConnectingNode(nodeToEdit.id)}
                        onCancelConnect={() => setConnectingNode(null)}
                        onConnectTo={(toNodeId) => {
                          handleCreateEdge(nodeToEdit.id, toNodeId);
                        }}
                        onRemoveConnection={(fromNodeId, toNodeId) => {
                          handleDeleteEdge(fromNodeId, toNodeId);
                        }}
                        showDeleteButton={!nodeToEdit.is_goal}
                      />
                    );
                  })()}
                </div>
              </div>
            ) : (
              <Card className="h-full flex flex-col">
                <CardHeader>
                  <CardTitle>Node Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Click on a node in the flowchart to edit it, or use the "Add Node" button to create a new one.
                  </p>
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => {
                      setShowAIPanel(true);
                      setEditingNode(null);
                    }}
                  >
                    🤖 Get AI Suggestions
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Delete Node Dialog */}
      <AlertDialog open={deleteNodeDialogOpen} onOpenChange={setDeleteNodeDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Node</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this node? This action cannot be undone and will remove all connections associated with it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteNodeConfirm} variant="destructive">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Edge Dialog */}
      <AlertDialog open={deleteEdgeDialogOpen} onOpenChange={setDeleteEdgeDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Connection</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this connection between nodes?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteEdgeConfirm} variant="destructive">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NodeForm({ toNodeId, node, onSubmit, onCancel }) {
  const [formData, setFormData] = useState({
    task_title: node?.task_title || '',
    task_description: node?.task_description || '',
    assignee: node?.assignee || '',
    completion_status: node?.completion_status || 'pending',
    associated_files: node?.associated_files || []
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      ...formData,
      parent_id: toNodeId  // Keep for backward compatibility, but we'll use edges
    });
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files).map(f => f.name);
    setFormData({ ...formData, associated_files: files });
  };

  return (
    <form onSubmit={handleSubmit} className="node-form">
      <div className="form-group">
        <label>Task Title *</label>
        <input
          type="text"
          value={formData.task_title}
          onChange={(e) => setFormData({ ...formData, task_title: e.target.value })}
          required
        />
      </div>
      <div className="form-group">
        <label>Task Description</label>
        <textarea
          value={formData.task_description}
          onChange={(e) => setFormData({ ...formData, task_description: e.target.value })}
        />
      </div>
      <div className="form-row">
        <div className="form-group">
          <label>Assignee</label>
          <input
            type="text"
            value={formData.assignee}
            onChange={(e) => setFormData({ ...formData, assignee: e.target.value })}
            placeholder="e.g., AI Agent, John Doe"
          />
        </div>
        <div className="form-group">
          <label>Status</label>
          <select
            value={formData.completion_status}
            onChange={(e) => setFormData({ ...formData, completion_status: e.target.value })}
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>
      <div className="form-group">
        <label>Associated Files</label>
        <input
          type="file"
          multiple
          onChange={handleFileChange}
        />
        {formData.associated_files.length > 0 && (
          <div className="file-list">
            {formData.associated_files.map((file, idx) => (
              <span key={idx} className="file-tag">{file}</span>
            ))}
          </div>
        )}
      </div>
      <div className="form-actions">
        <button type="submit" className="btn-primary">
          {node ? 'Update' : 'Create'} Node
        </button>
        <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
      </div>
    </form>
  );
}

export default TreeView;

