import React from 'react';
import { Handle, Position } from 'reactflow';
import { Badge } from './ui/badge';
import { Card, CardContent } from './ui/card';
import { cn } from '../lib/utils';

function CustomNode({ data }) {
  const statusVariants = {
    pending: 'bg-cool-horizon', // cool-horizon
    in_progress: 'bg-dusty-grape', // dusty-grape
    completed: 'bg-royal-plum' // royal-plum
  };

  const statusText = {
    pending: 'Pending',
    in_progress: 'In Progress',
    completed: 'Completed'
  };

  return (
    <Card className={cn(
      "min-w-[200px] max-w-[300px] shadow-sm transition-shadow hover:shadow-md relative",
      data.is_goal && "bg-gradient-to-br from-periwinkle to-card border-dusty-grape"
    )}>
      <Handle type="target" position={Position.Top} className="!w-4 !h-4 !bg-primary !border-2 !border-white !rounded-full" />
      
      <CardContent className="p-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {data.is_goal && <Badge variant="default" className="text-xs">GOAL</Badge>}
            <h4 className="text-sm font-semibold text-foreground flex-1 min-w-0 break-words">
              {data.is_goal ? (data.treeName || data.task_title) : data.task_title}
            </h4>
            <Badge className={cn(
              statusVariants[data.completion_status] || 'bg-dusty-grape',
              'text-white text-xs'
            )}>
              {statusText[data.completion_status] || data.completion_status?.replace('_', ' ') || 'pending'}
            </Badge>
          </div>
          
          {data.task_description && (
            <p className={cn(
              "text-xs text-muted-foreground leading-relaxed",
              data.is_goal ? "line-clamp-3 font-normal" : "line-clamp-2"
            )}>
              {data.task_description}
            </p>
          )}
          
          {data.assignee && (
            <div className="text-xs text-muted-foreground">👤 {data.assignee}</div>
          )}
          
          {data.inputs && data.inputs.length > 0 && (
            <div className="text-xs text-muted-foreground pt-2 border-t">
              <small>Inputs: {data.inputs.length}</small>
            </div>
          )}
        </div>
      </CardContent>
      
      {!data.is_goal && <Handle type="source" position={Position.Bottom} className="!w-4 !h-4 !bg-primary !border-2 !border-white !rounded-full" />}
    </Card>
  );
}

export default CustomNode;

