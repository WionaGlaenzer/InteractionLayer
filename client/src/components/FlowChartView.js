import React, { useCallback, useMemo, useRef, useEffect } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import './FlowChartView.css';
import CustomNode from './CustomNode';

const nodeTypes = {
  custom: CustomNode,
};

function FlowChartView({ nodes, edges, onNodeClick, onEdgeClick, onPaneClick, onPaneRightClick, connectingFrom, onConnect, treeGoal, treeName }) {
  const [reactFlowNodes, setNodes, onNodesChange] = useNodesState([]);
  const [reactFlowEdges, setEdges, onEdgesChange] = useEdgesState([]);
  const hasInitialFit = useRef(false);
  const previousNodeIds = useRef(new Set());
  const existingPositionsRef = useRef(new Map());

  // Convert our nodes to react-flow format with hierarchical layout
  // Preserve existing positions when possible to prevent view reset
  useEffect(() => {
    if (!nodes || nodes.length === 0) {
      setNodes([]);
      return;
    }
    
    // Ensure treeName and treeGoal are available
    if (!treeName || !treeGoal) {
      return; // Wait for tree data
    }

    const currentNodeIds = new Set(nodes.map(n => n.id.toString()));
    const nodesChanged = currentNodeIds.size !== previousNodeIds.current.size ||
      ![...currentNodeIds].every(id => previousNodeIds.current.has(id));
    
    // Build a map for quick lookup
    const nodeMap = new Map();
    nodes.forEach(node => {
      nodeMap.set(node.id, node);
    });

    // Calculate levels: goal is level 0, nodes that are inputs to goal are level 1, etc.
    const levels = new Map();
    const visited = new Set();
    
    const calculateLevel = (nodeId, currentLevel = 0) => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);
      
      const node = nodeMap.get(nodeId);
      if (!node) return;
      
      if (node.is_goal) {
        levels.set(nodeId, 0);
      } else {
        // Find the minimum level of nodes that this node is an input to
        let minLevel = Infinity;
        if (node.outputs && node.outputs.length > 0) {
          node.outputs.forEach(outputNode => {
            if (!levels.has(outputNode.id)) {
              calculateLevel(outputNode.id, currentLevel + 1);
            }
            const outputLevel = levels.get(outputNode.id);
            if (outputLevel !== undefined) {
              minLevel = Math.min(minLevel, outputLevel);
            }
          });
          levels.set(nodeId, minLevel === Infinity ? 999 : minLevel - 1);
        } else {
          // Node with no outputs - place it at a reasonable level
          levels.set(nodeId, 1);
        }
      }
      
      // Process inputs
      if (node.inputs && node.inputs.length > 0) {
        node.inputs.forEach(inputNode => {
          calculateLevel(inputNode.id, currentLevel - 1);
        });
      }
    };

    // Start from goal node
    const goalNode = nodes.find(n => n.is_goal);
    if (goalNode) {
      calculateLevel(goalNode.id);
    }
    
    // Calculate levels for any remaining unvisited nodes (disconnected nodes)
    nodes.forEach(node => {
      if (!levels.has(node.id)) {
        levels.set(node.id, 1); // Default level for disconnected nodes
      }
    });
    
    // Group nodes by level
    const nodesByLevel = new Map();
    nodes.forEach(node => {
      const level = levels.get(node.id) ?? 1;
      if (!nodesByLevel.has(level)) {
        nodesByLevel.set(level, []);
      }
      nodesByLevel.get(level).push(node);
    });

    // Position nodes - preserve existing positions if node already exists
    const flowNodes = nodes.map((node) => {
      if (!node || !node.id) {
        console.warn('Invalid node found:', node);
        return null;
      }

      const nodeId = node.id.toString();
      const existingPosition = existingPositionsRef.current.get(nodeId);
      
      // If node exists and structure hasn't changed, keep its position
      // Only preserve if the node ID was in the previous set (not a new node)
      const isNewNode = !previousNodeIds.current.has(nodeId);
      if (existingPosition && !nodesChanged && !isNewNode) {
        return {
          id: nodeId,
          type: 'custom',
          position: existingPosition,
          data: {
            ...node,
            label: node.task_title || 'Untitled',
            goal: node.is_goal ? treeGoal : undefined, // Pass tree goal to goal nodes
            treeName: node.is_goal ? treeName : undefined, // Pass tree name to goal nodes
          },
          style: {
            // Remove inline styles - let the Card component handle styling
            background: 'transparent',
            border: 'none',
          },
        };
      }
      
      // Calculate new position for new nodes or when structure changes
      const level = levels.get(node.id) ?? 1;
      const levelNodes = nodesByLevel.get(level) || [];
      const indexInLevel = levelNodes.indexOf(node);
      const nodesInLevel = Math.max(1, levelNodes.length);
      
      let position = { x: 0, y: 0 };
      
      if (node.is_goal) {
        position = { x: 400, y: 50 };
      } else {
        // Arrange nodes in level horizontally, centered
        const spacing = 250;
        const totalWidth = Math.max(0, (nodesInLevel - 1) * spacing);
        const startX = 400 - (totalWidth / 2);
        const y = 150 + (Math.min(level, 10) * 180); // Cap level at 10 to prevent off-screen
        
        position = {
          x: startX + (indexInLevel * spacing),
          y: y
        };
      }

      // Use existing position only if structure hasn't changed AND position exists
      // For new nodes, always use calculated position
      const finalPosition = (existingPosition && !nodesChanged) ? existingPosition : position;
      
      // Store position in ref for future renders
      existingPositionsRef.current.set(nodeId, finalPosition);
      
      return {
        id: nodeId,
        type: 'custom',
        position: finalPosition,
        data: {
          ...node,
          label: node.task_title || 'Untitled',
          goal: node.is_goal ? treeGoal : undefined, // Pass tree goal to goal nodes
          treeName: node.is_goal ? treeName : undefined, // Pass tree name to goal nodes
        },
        style: {
          // Remove inline styles - let the Card component handle styling
          background: 'transparent',
          border: 'none',
        },
      };
    }).filter(node => node !== null); // Remove any null nodes
    
    if (flowNodes.length > 0) {
      setNodes(flowNodes);
      previousNodeIds.current = currentNodeIds;
    } else {
      console.warn('No valid nodes to display');
    }
  }, [nodes, setNodes, treeName, treeGoal]);

  // Convert our edges to react-flow format
  useMemo(() => {
    const flowEdges = edges.map((edge) => ({
      id: `e${edge.from_node_id}-${edge.to_node_id}`,
      source: edge.from_node_id.toString(),
      target: edge.to_node_id.toString(),
      type: 'smoothstep',
      animated: false,
      markerEnd: {
        type: MarkerType.ArrowClosed,
      },
      style: {
        stroke: '#6b5ca5', // dusty-grape
        strokeWidth: 2,
      },
    }));
    setEdges(flowEdges);
  }, [edges, setEdges]);

  const onConnectFlow = useCallback(
    (params) => {
      // Prevent self-connections
      if (params.source === params.target) {
        return;
      }
      if (onConnect) {
        onConnect(parseInt(params.source), parseInt(params.target));
      } else {
        // If no handler, just add the edge visually
        setEdges((eds) => addEdge(params, eds));
      }
    },
    [onConnect, setEdges]
  );

  // Update positions ref when nodes change (via React Flow's onNodesChange)
  const onNodesChangeWithPositionTracking = useCallback((changes) => {
    onNodesChange(changes);
    // Update position ref when nodes are moved
    changes.forEach(change => {
      if (change.type === 'position' && change.position) {
        existingPositionsRef.current.set(change.id, change.position);
      }
    });
  }, [onNodesChange]);

  const onNodeClickFlow = useCallback(
    (event, node) => {
      if (onNodeClick) {
        onNodeClick(parseInt(node.id));
      }
    },
    [onNodeClick]
  );

  const onEdgeClickFlow = useCallback(
    (event, edge) => {
      if (onEdgeClick) {
        const fromNodeId = parseInt(edge.source);
        const toNodeId = parseInt(edge.target);
        onEdgeClick(fromNodeId, toNodeId);
      }
    },
    [onEdgeClick]
  );

  const onPaneContextMenu = useCallback(
    (event) => {
      event.preventDefault();
      if (onPaneRightClick) {
        onPaneRightClick(event);
      }
    },
    [onPaneRightClick]
  );

  const reactFlowInstance = useRef(null);

  // Fit view only on initial load
  useEffect(() => {
    if (!hasInitialFit.current && reactFlowNodes.length > 0 && reactFlowInstance.current) {
      setTimeout(() => {
        reactFlowInstance.current.fitView({ padding: 0.2, duration: 400 });
        hasInitialFit.current = true;
      }, 100);
    }
  }, [reactFlowNodes.length]);

  const onInit = useCallback((instance) => {
    reactFlowInstance.current = instance;
  }, []);

  return (
    <div className="flowchart-container w-full h-full">
      <ReactFlow
        nodes={reactFlowNodes}
        edges={reactFlowEdges}
        onNodesChange={onNodesChangeWithPositionTracking}
        onEdgesChange={onEdgesChange}
        onConnect={onConnectFlow}
        onNodeClick={onNodeClickFlow}
        onEdgeClick={onEdgeClickFlow}
        onPaneClick={onPaneClick}
        onPaneContextMenu={onPaneContextMenu}
        onInit={onInit}
        nodeTypes={nodeTypes}
        fitView={false}
        attributionPosition="bottom-left"
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  );
}

export default FlowChartView;

