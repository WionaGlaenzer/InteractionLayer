import React, { useState, useEffect } from 'react';
import './App.css';
import TreeList from './components/TreeList';
import TreeView from './components/TreeView';
import api from './services/api';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Textarea } from './components/ui/textarea';

function App() {
  const [trees, setTrees] = useState([]);
  const [selectedTree, setSelectedTree] = useState(null);
  const [showCreateTree, setShowCreateTree] = useState(false);

  useEffect(() => {
    loadTrees();
  }, []);

  const loadTrees = async () => {
    try {
      const data = await api.getAllTrees();
      setTrees(data);
    } catch (error) {
      console.error('Error loading trees:', error);
    }
  };

  const handleCreateTree = async (treeData) => {
    try {
      const newTree = await api.createTree(treeData);
      setTrees([...trees, newTree]);
      setShowCreateTree(false);
      setSelectedTree(newTree);
    } catch (error) {
      console.error('Error creating tree:', error);
    }
  };

  const handleSelectTree = async (treeId) => {
    try {
      const tree = await api.getTreeById(treeId);
      setSelectedTree(tree);
    } catch (error) {
      console.error('Error loading tree:', error);
    }
  };

  const handleDeleteTree = async (treeId) => {
    try {
      await api.deleteTree(treeId);
      setTrees(trees.filter(t => t.id !== treeId));
      if (selectedTree && selectedTree.id === treeId) {
        setSelectedTree(null);
      }
    } catch (error) {
      console.error('Error deleting tree:', error);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b bg-card">
        <div className="flex h-16 items-center justify-between px-6">
          <h1 className="text-xl font-semibold">Working Tree Manager</h1>
          <Button onClick={() => setShowCreateTree(true)}>
            Create New Tree
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden min-h-0">
        <div className="w-[300px] border-r bg-card overflow-y-auto flex-shrink-0">
          <TreeList
            trees={trees}
            selectedTree={selectedTree}
            onSelectTree={handleSelectTree}
            onDeleteTree={handleDeleteTree}
          />
        </div>

        <div className={`flex-1 min-w-0 ${selectedTree ? 'flex flex-col overflow-hidden' : 'p-8'}`}>
          {showCreateTree ? (
            <CreateTreeForm
              onSubmit={handleCreateTree}
              onCancel={() => setShowCreateTree(false)}
            />
          ) : selectedTree ? (
            <TreeView tree={selectedTree} onTreeUpdate={loadTrees} />
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-muted-foreground">Select a tree from the sidebar or create a new one to get started.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CreateTreeForm({ onSubmit, onCancel }) {
  const [formData, setFormData] = useState({
    name: '',
    goal: ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
    setFormData({ name: '', goal: '' });
  };

  return (
    <div className="flex items-center justify-center min-h-full">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Create New Working Tree</CardTitle>
          <CardDescription>Define a new working tree with a title and goal</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Tree Name</Label>
              <Input
                id="name"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="goal">Goal</Label>
              <Textarea
                id="goal"
                value={formData.goal}
                onChange={(e) => setFormData({ ...formData, goal: e.target.value })}
                required
                rows={4}
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button type="submit">Create Tree</Button>
              <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default App;

