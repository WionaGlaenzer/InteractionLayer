import React, { useState } from 'react';
import { Button } from './ui/button';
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

function TreeList({ trees, selectedTree, onSelectTree, onDeleteTree }) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [treeToDelete, setTreeToDelete] = useState(null);

  const handleDeleteClick = (e, treeId) => {
    e.stopPropagation();
    setTreeToDelete(treeId);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (treeToDelete) {
      onDeleteTree(treeToDelete);
      setTreeToDelete(null);
    }
    setDeleteDialogOpen(false);
  };

  return (
    <>
      <div className="h-full flex flex-col">
        <div className="p-4 border-b bg-muted/50">
          <h2 className="text-lg font-semibold">Working Trees</h2>
        </div>
        {trees.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">No trees yet. Create one to get started!</div>
        ) : (
          <ul className="flex-1 overflow-y-auto">
            {trees.map(tree => (
              <li
                key={tree.id}
                className={cn(
                  "p-4 border-b cursor-pointer transition-colors hover:bg-accent flex justify-between items-center",
                  selectedTree && selectedTree.id === tree.id && "bg-accent border-l-4 border-l-primary"
                )}
                onClick={() => onSelectTree(tree.id)}
              >
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-sm truncate">{tree.name}</h3>
                  {tree.goal && (
                    <p className="text-xs text-muted-foreground truncate mt-1">
                      {tree.goal}
                    </p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 ml-2 flex-shrink-0"
                  onClick={(e) => handleDeleteClick(e, tree.id)}
                >
                  ×
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Tree</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this tree? This action cannot be undone and will delete all nodes and connections associated with it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} variant="destructive">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default TreeList;

