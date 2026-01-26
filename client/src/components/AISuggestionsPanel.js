import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import { Badge } from './ui/badge';
import api from '../services/api';
import { cn } from '../lib/utils';

function AISuggestionsPanel({ tree, goalNode, onAddNode, onUpdateGoal, onClose, onUpdateGoalNode }) {
  const [shortGoal, setShortGoal] = useState(tree?.goal || '');
  const [detailedSpec, setDetailedSpec] = useState('');
  const [specAddedToGoal, setSpecAddedToGoal] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [isGeneratingSpec, setIsGeneratingSpec] = useState(false);
  const [isGeneratingSuggestions, setIsGeneratingSuggestions] = useState(false);
  const [isUpdatingSuggestions, setIsUpdatingSuggestions] = useState(false);
  const [addedSuggestions, setAddedSuggestions] = useState(new Set());
  const [acceptedSuggestionIds, setAcceptedSuggestionIds] = useState(() => new Map()); // local_id -> created node id

  useEffect(() => {
    if (tree?.goal) {
      setShortGoal(tree.goal);
    }
    // Check if goal node already has a description (spec was already added)
    if (goalNode?.task_description) {
      setSpecAddedToGoal(true);
      setDetailedSpec(goalNode.task_description);
    }
  }, [tree, goalNode]);

  const handleGenerateSpec = async () => {
    if (!shortGoal.trim()) return;
    
    setIsGeneratingSpec(true);
    try {
      const response = await api.generateGoalSpecification(shortGoal);
      setDetailedSpec(response.specification);
      setSpecAddedToGoal(false); // Reset when new spec is generated
    } catch (error) {
      console.error('Error generating specification:', error);
      alert('Failed to generate goal specification. Please try again.');
    } finally {
      setIsGeneratingSpec(false);
    }
  };

  const handleAddToGoal = async () => {
    if (!detailedSpec.trim() || !goalNode) return;
    
    try {
      // Update the goal node's task_description with the generated specification
      if (onUpdateGoalNode) {
        await onUpdateGoalNode(goalNode.id, {
          task_title: goalNode.task_title,
          task_description: detailedSpec,
          assignee: goalNode.assignee || '',
          completion_status: goalNode.completion_status || 'pending',
          associated_files: goalNode.associated_files || []
        });
      }
      // Update the tree's goal with the detailed specification
      if (onUpdateGoal) {
        await onUpdateGoal(detailedSpec);
      }
      setSpecAddedToGoal(true);
    } catch (error) {
      console.error('Error adding specification to goal:', error);
      alert('Failed to add specification to goal. Please try again.');
    }
  };

  const handleGenerateSuggestions = async () => {
    const goalDescription = detailedSpec || shortGoal;
    if (!goalDescription.trim()) {
      alert('Please generate a goal specification first or enter a goal description.');
      return;
    }

    setIsGeneratingSuggestions(true);
    try {
      // Generate a larger batch of suggestions (6 instead of 3)
      const response = await api.suggestNodes(goalDescription, tree?.id, 6);
      const normalized = (response.suggestions || []).map((s, idx) => ({
        local_id: s.local_id || `s${idx + 1}`,
        title: s.title,
        description: s.description,
        inputs: Array.isArray(s.inputs) ? s.inputs : [],
        outputs: Array.isArray(s.outputs) ? s.outputs : [],
      }));
      setSuggestions(normalized);
      setAddedSuggestions(new Set());
      setAcceptedSuggestionIds(new Map());
    } catch (error) {
      console.error('Error generating suggestions:', error);
      alert('Failed to generate node suggestions. Please try again.');
    } finally {
      setIsGeneratingSuggestions(false);
    }
  };

  const normalizeRef = (ref) => {
    if (ref === null || ref === undefined) return null;
    if (typeof ref === 'number' && Number.isFinite(ref)) return ref;
    if (typeof ref === 'string') {
      const t = ref.trim();
      if (!t) return null;
      const numeric = Number(t);
      if (!Number.isNaN(numeric)) return numeric;
      return t; // local_id string
    }
    return null;
  };

  // Turn refs (numbers or local_ids) into numbers (existing ids) when possible.
  const resolveRefsToExistingIds = (refs, localIdToNodeId) => {
    const resolved = [];
    for (const raw of refs || []) {
      const ref = normalizeRef(raw);
      if (ref === null) continue;
      if (typeof ref === 'number') {
        resolved.push(ref);
        continue;
      }
      if (typeof ref === 'string') {
        const mapped = localIdToNodeId.get(ref);
        if (mapped) resolved.push(mapped);
      }
    }
    return resolved;
  };

  const getCrossLinksForSuggestion = (suggestion, localIdToNodeId) => {
    // If other accepted suggestions point to this suggestion via local_id, connect them now.
    const targetLocalId = suggestion.local_id;
    if (!targetLocalId) return { inputs: [], outputs: [] };

    const extraInputs = [];
    const extraOutputs = [];

    for (const other of suggestions) {
      if (!other?.local_id || other.local_id === targetLocalId) continue;
      const otherAcceptedId = localIdToNodeId.get(other.local_id);
      if (!otherAcceptedId) continue;

      const otherOutputs = (other.outputs || []).map(normalizeRef);
      const otherInputs = (other.inputs || []).map(normalizeRef);

      // other -> this
      if (otherOutputs.includes(targetLocalId)) {
        extraInputs.push(otherAcceptedId);
      }
      // this -> other
      if (otherInputs.includes(targetLocalId)) {
        extraOutputs.push(otherAcceptedId);
      }
    }

    return { inputs: extraInputs, outputs: extraOutputs };
  };

  const handleUpdateRemainingSuggestions = async (newlyAddedNode) => {
    const goalDescription = detailedSpec || shortGoal;
    if (!goalDescription.trim() || suggestions.length === 0) return;

    // Get remaining suggestions (not yet added)
    const remainingSuggestions = suggestions.filter(
      s => !addedSuggestions.has(s.title)
    );

    if (remainingSuggestions.length === 0) return;

    setIsUpdatingSuggestions(true);
    try {
      // Update suggestions incrementally with minimal context
      const response = await api.updateSuggestions(
        goalDescription,
        {
          id: newlyAddedNode.id,
          task_title: newlyAddedNode.task_title,
          task_description: newlyAddedNode.task_description || ''
        },
        remainingSuggestions,
        tree?.id
      );
      
      // Update suggestions list, keeping the ones that were already added
      const addedSuggestionsList = suggestions.filter(s => addedSuggestions.has(s.title));
      setSuggestions([...addedSuggestionsList, ...(response.suggestions || [])]);
    } catch (error) {
      console.error('Error updating suggestions:', error);
      // Silently fail - user can manually regenerate if needed
    } finally {
      setIsUpdatingSuggestions(false);
    }
  };

  const handleAddSuggestion = async (suggestion) => {
    if (addedSuggestions.has(suggestion.title)) return;

    try {
      const currentMap = acceptedSuggestionIds;

      // Resolve as many dependencies as possible right now:
      // - numeric ids are already resolvable
      // - local_ids become resolvable once the referenced suggestion has been accepted
      const resolvedInputs = resolveRefsToExistingIds(suggestion.inputs || [], currentMap);
      const resolvedOutputs = resolveRefsToExistingIds(suggestion.outputs || [], currentMap);

      // Also connect to already-accepted suggestions that reference this one.
      const cross = getCrossLinksForSuggestion(suggestion, currentMap);
      const inputs = [...new Set([...resolvedInputs, ...cross.inputs])];
      const outputs = [...new Set([...resolvedOutputs, ...cross.outputs])];

      console.debug('[AI Suggestion] Adding node', {
        title: suggestion.title,
        inputs,
        outputs
      });
      const newNode = await onAddNode({
        task_title: suggestion.title,
        task_description: suggestion.description,
        assignee: '',
        completion_status: 'pending',
        associated_files: [],
        // Do not force-connect to goal; rely on suggested inputs/outputs
        parent_id: null,
        inputs,
        outputs
      });
      
      setAddedSuggestions(prev => new Set([...prev, suggestion.title]));

      if (newNode && suggestion.local_id) {
        setAcceptedSuggestionIds(prev => {
          const next = new Map(prev);
          next.set(suggestion.local_id, newNode.id);
          return next;
        });
      }
      
      // Automatically update remaining suggestions to account for the new node
      // This happens in the background and doesn't block the UI
      if (newNode) {
        handleUpdateRemainingSuggestions(newNode);
      }
    } catch (error) {
      console.error('Error adding suggestion:', error);
      alert('Failed to add node. Please try again.');
    }
  };

  return (
    <div className="h-full w-full flex flex-col overflow-hidden">
      <Card className="h-full w-full flex flex-col overflow-hidden">
        <CardHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>AI Assistant</CardTitle>
              <CardDescription>Get AI help to expand your working tree</CardDescription>
            </div>
            {onClose && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                title="Close"
              >
                ×
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-y-auto space-y-6" style={{ minHeight: 0 }}>
        {/* Goal Input Section */}
        <div className="space-y-2">
          <Label htmlFor="short-goal">Goal Description</Label>
          <Textarea
            id="short-goal"
            name="short-goal"
            value={shortGoal}
            onChange={(e) => setShortGoal(e.target.value)}
            placeholder="Enter a short description of your goal..."
            rows={3}
          />
          <Button 
            onClick={handleGenerateSpec} 
            disabled={!shortGoal.trim() || isGeneratingSpec}
            className="w-full"
          >
            {isGeneratingSpec ? 'Generating...' : 'Generate Detailed Specification'}
          </Button>
        </div>

        {/* Detailed Specification */}
        {detailedSpec && !specAddedToGoal && (
          <div className="space-y-2">
            <Label>Detailed Goal Specification</Label>
            <div className="p-4 bg-muted rounded-md text-sm whitespace-pre-wrap max-h-64 overflow-y-auto">
              {detailedSpec}
            </div>
            <div className="flex gap-2">
              <Button 
                onClick={handleAddToGoal}
                className="flex-1"
              >
                Add to Goal
              </Button>
              <Button 
                onClick={handleGenerateSuggestions} 
                disabled={isGeneratingSuggestions}
                variant="outline"
                className="flex-1"
              >
                {isGeneratingSuggestions ? 'Generating...' : 'Generate Suggestions'}
              </Button>
            </div>
          </div>
        )}

        {/* Show message if spec was added */}
        {specAddedToGoal && (
          <div className="space-y-2">
            <div className="p-4 bg-muted rounded-md text-sm text-center text-muted-foreground">
              ✓ Detailed specification has been added to the goal node
            </div>
            <Button 
              onClick={handleGenerateSuggestions} 
              disabled={isGeneratingSuggestions || !detailedSpec}
              variant="outline"
              className="w-full"
            >
              {isGeneratingSuggestions ? 'Generating Suggestions...' : 'Generate Node Suggestions'}
            </Button>
          </div>
        )}

        {/* Node Suggestions */}
        {suggestions.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Suggested Nodes</Label>
              {isUpdatingSuggestions && (
                <span className="text-xs text-muted-foreground">Updating...</span>
              )}
            </div>
            <div className="space-y-2">
              {suggestions.map((suggestion, index) => {
                const isAdded = addedSuggestions.has(suggestion.title);
                return (
                  <Card key={index} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-sm">{suggestion.title}</h4>
                        {suggestion.description && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {suggestion.description}
                          </p>
                        )}
                      </div>
                      <Button
                        size="icon"
                        variant={isAdded ? "outline" : "default"}
                        onClick={() => !isAdded && handleAddSuggestion(suggestion)}
                        disabled={isAdded}
                        className="flex-shrink-0"
                        title={isAdded ? "Already added" : "Add to tree"}
                      >
                        {isAdded ? '✓' : '+'}
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {!detailedSpec && !suggestions.length && (
          <div className="text-center text-sm text-muted-foreground py-8">
            Enter a goal description and generate a detailed specification to get started.
          </div>
        )}
      </CardContent>
      </Card>
    </div>
  );
}

export default AISuggestionsPanel;

