import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { cn } from '../lib/utils';
import api from '../services/api';

function NodeItem({ 
  node, 
  isEditing, 
  isConnecting,
  inputs = [],
  outputs = [],
  allNodes = [],
  treeId,
  onEdit, 
  onCancelEdit, 
  onUpdate, 
  onDelete, 
  onAddInput,
  onConnect,
  onCancelConnect,
  onConnectTo,
  onRemoveConnection,
  showDeleteButton = false
}) {
  if (isEditing) {
    return (
      <Card className="h-full flex flex-col overflow-hidden">
        <CardHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              Edit Node
            </CardTitle>
            {node.is_goal && <Badge variant="default">GOAL</Badge>}
          </div>
        </CardHeader>
        <div className="flex-1 overflow-y-auto min-h-0">
          <NodeForm
            node={node}
            treeId={treeId}
            onSubmit={onUpdate}
            onCancel={onCancelEdit}
            onDelete={showDeleteButton ? onDelete : null}
          />
        </div>
      </Card>
    );
  }

  if (isConnecting) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {node.is_goal && <Badge variant="default">GOAL</Badge>}
            {node.task_title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">Select a node to connect as input to this node:</p>
          <div className="space-y-2">
            {allNodes.map(otherNode => (
              <Button
                key={otherNode.id}
                variant="outline"
                className="w-full justify-start"
                onClick={() => onConnectTo(otherNode.id)}
              >
                {otherNode.task_title}
              </Button>
            ))}
            {allNodes.length === 0 && (
              <p className="text-sm text-muted-foreground">No other nodes available to connect</p>
            )}
          </div>
          <Button onClick={onCancelConnect} variant="outline" className="w-full mt-4">
            Cancel
          </Button>
        </CardContent>
      </Card>
    );
  }

  const statusVariants = {
    pending: 'bg-cool-horizon',
    in_progress: 'bg-dusty-grape',
    completed: 'bg-royal-plum'
  };

  const statusText = {
    pending: 'Pending',
    in_progress: 'In Progress',
    completed: 'Completed'
  };

  const files = typeof node.associated_files === 'string' 
    ? JSON.parse(node.associated_files || '[]')
    : (node.associated_files || []);

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {node.is_goal && <Badge variant="default">GOAL</Badge>}
            <CardTitle>{node.task_title}</CardTitle>
          </div>
          <Badge className={cn(statusVariants[node.completion_status] || 'bg-dusty-grape', 'text-white')}>
            {statusText[node.completion_status] || node.completion_status?.replace('_', ' ')}
          </Badge>
        </div>
        {node.task_description && (
          <CardDescription className="mt-2">{node.task_description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {node.assignee && (
          <div className="text-sm">
            <span className="font-medium">Assignee:</span> {node.assignee}
          </div>
        )}
        {files.length > 0 && (
          <div className="space-y-2">
            <span className="text-sm font-medium">Files:</span>
            <div className="flex flex-wrap gap-2">
              {files.map((file, idx) => (
                <Badge key={idx} variant="outline">{file}</Badge>
              ))}
            </div>
          </div>
        )}
        
        {inputs.length > 0 && (
          <div className="space-y-2">
            <span className="text-sm font-medium">Inputs (required for this node):</span>
            <div className="flex flex-wrap gap-2">
              {inputs.map(inputNode => (
                <Badge key={inputNode.id} variant="secondary" className="flex items-center gap-1">
                  {inputNode.task_title}
                  <button
                    onClick={() => onRemoveConnection(inputNode.id, node.id)}
                    className="ml-1 hover:text-destructive"
                    title="Remove connection"
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
          </div>
        )}
        
        {outputs.length > 0 && (
          <div className="space-y-2">
            <span className="text-sm font-medium">Used by (this node is an input to):</span>
            <div className="flex flex-wrap gap-2">
              {outputs.map(outputNode => (
                <Badge key={outputNode.id} variant="secondary">
                  {outputNode.task_title}
                </Badge>
              ))}
            </div>
          </div>
        )}
        
        <div className="flex gap-2 pt-4 border-t">
          <Button variant="outline" size="sm" onClick={onEdit}>Edit</Button>
          <Button variant="outline" size="sm" onClick={onAddInput}>Add Input</Button>
          <Button variant="outline" size="sm" onClick={onConnect}>Connect</Button>
          {!node.is_goal && (
            <Button variant="destructive" size="sm" onClick={onDelete}>Delete</Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function NodeForm({ node, treeId, onSubmit, onCancel, onDelete }) {
  const [formData, setFormData] = React.useState({
    task_title: node?.task_title || '',
    task_description: node?.task_description || '',
    assignee: node?.assignee || '',
    completion_status: node?.completion_status || 'pending',
    associated_files: node?.associated_files 
      ? (typeof node.associated_files === 'string' ? JSON.parse(node.associated_files) : node.associated_files)
      : []
  });
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);

  // Update form data when node changes
  React.useEffect(() => {
    if (node) {
      setFormData({
        task_title: node.task_title || '',
        task_description: node.task_description || '',
        assignee: node.assignee || '',
        completion_status: node.completion_status || 'pending',
        associated_files: node.associated_files 
          ? (typeof node.associated_files === 'string' ? JSON.parse(node.associated_files) : node.associated_files)
          : []
      });
    }
  }, [node?.id]); // Update when node ID changes

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files).map(f => f.name);
    setFormData({ ...formData, associated_files: files });
  };

  const handleGenerateDescription = async () => {
    if (!formData.task_title.trim()) {
      alert('Please enter a task title first.');
      return;
    }

    setIsGeneratingDescription(true);
    try {
      const response = await api.generateTaskDescription(
        formData.task_title,
        formData.task_description,
        node?.id,
        treeId
      );
      setFormData({ ...formData, task_description: response.description });
    } catch (error) {
      console.error('Error generating task description:', error);
      alert('Failed to generate task description. Please try again.');
    } finally {
      setIsGeneratingDescription(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="h-full flex flex-col overflow-hidden">
      <CardContent className="flex-1 overflow-y-auto space-y-4 min-h-0">
        <div className="space-y-2">
          <Label htmlFor="task_title">Title *</Label>
          <Input
            id="task_title"
            type="text"
            value={formData.task_title}
            onChange={(e) => setFormData({ ...formData, task_title: e.target.value })}
            required
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="task_description">Task Description</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleGenerateDescription}
              disabled={isGeneratingDescription || !formData.task_title.trim()}
              className="flex items-center gap-1"
            >
              {isGeneratingDescription ? (
                <>
                  <span className="animate-spin">⏳</span>
                  Generating...
                </>
              ) : (
                <>
                  Generate with AI
                </>
              )}
            </Button>
          </div>
          <Textarea
            id="task_description"
            value={formData.task_description}
            onChange={(e) => setFormData({ ...formData, task_description: e.target.value })}
            rows={4}
            placeholder={formData.task_description ? undefined : "Enter a description or click 'Generate with AI' to expand on your task title..."}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="assignee">Assignee</Label>
            <Input
              id="assignee"
              type="text"
              value={formData.assignee}
              onChange={(e) => setFormData({ ...formData, assignee: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="completion_status">Status</Label>
            <Select
              value={formData.completion_status}
              onValueChange={(value) => setFormData({ ...formData, completion_status: value })}
            >
              <SelectTrigger id="completion_status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="files">Associated Files</Label>
          <Input
            id="files"
            type="file"
            multiple
            onChange={handleFileChange}
          />
          {formData.associated_files.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {formData.associated_files.map((file, idx) => (
                <Badge key={idx} variant="outline">{file}</Badge>
              ))}
            </div>
          )}
        </div>
      </CardContent>
      <div className="p-6 border-t flex justify-end gap-2 flex-shrink-0">
        <Button type="submit">Update</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        {onDelete && (
          <Button type="button" variant="destructive" onClick={onDelete}>Delete</Button>
        )}
      </div>
    </form>
  );
}

export default NodeItem;

