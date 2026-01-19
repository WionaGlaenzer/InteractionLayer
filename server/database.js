const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, 'database.sqlite');

let db = null;

const init = () => {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('Error opening database:', err);
        reject(err);
        return;
      }
      console.log('Connected to SQLite database');
      createTables().then(resolve).catch(reject);
    });
  });
};

const createTables = () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Working Trees table
      // Note: if you had an older version of the app, delete database.sqlite once
      // so this schema (without description, with non-null goal) can take effect.
      db.run(`
        CREATE TABLE IF NOT EXISTS working_trees (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          goal TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) {
          reject(err);
          return;
        }
      });

      // Nodes table
      db.run(`
        CREATE TABLE IF NOT EXISTS nodes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          tree_id INTEGER NOT NULL,
          parent_id INTEGER,
          task_title TEXT NOT NULL,
          task_description TEXT,
          assignee TEXT,
          completion_status TEXT DEFAULT 'pending',
          associated_files TEXT,
          is_goal INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (tree_id) REFERENCES working_trees(id) ON DELETE CASCADE,
          FOREIGN KEY (parent_id) REFERENCES nodes(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) {
          reject(err);
          return;
        }
        // Add is_goal column to existing tables if it doesn't exist
        // SQLite doesn't support IF NOT EXISTS for ALTER TABLE, so we check first
        db.all("PRAGMA table_info(nodes)", (err, columns) => {
          if (err) {
            reject(err);
            return;
          }
          const hasIsGoal = columns.some(col => col.name === 'is_goal');
          if (!hasIsGoal) {
            db.run(`
              ALTER TABLE nodes ADD COLUMN is_goal INTEGER DEFAULT 0
            `, (err) => {
              if (err) {
                reject(err);
                return;
              }
              // Create edges table for graph structure
              createEdgesTable().then(resolve).catch(reject);
            });
          } else {
            // Create edges table for graph structure
            createEdgesTable().then(resolve).catch(reject);
          }
        });
      });
    });
  });
};

const createEdgesTable = () => {
  return new Promise((resolve, reject) => {
    // Edges table for many-to-many relationships
    // from_node_id -> to_node_id means "from_node is an input to to_node"
    db.run(`
      CREATE TABLE IF NOT EXISTS edges (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tree_id INTEGER NOT NULL,
        from_node_id INTEGER NOT NULL,
        to_node_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tree_id) REFERENCES working_trees(id) ON DELETE CASCADE,
        FOREIGN KEY (from_node_id) REFERENCES nodes(id) ON DELETE CASCADE,
        FOREIGN KEY (to_node_id) REFERENCES nodes(id) ON DELETE CASCADE,
        UNIQUE(from_node_id, to_node_id)
      )
    `, (err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
};

// Tree operations
const getAllTrees = () => {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM working_trees ORDER BY created_at DESC', (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const getTreeById = (id) => {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM working_trees WHERE id = ?', [id], (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const createTree = (name, goal) => {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO working_trees (name, goal) VALUES (?, ?)',
      [name, goal],
      function(err) {
        if (err) {
          reject(err);
          return;
        }
        const treeId = this.lastID;
        // Automatically create the goal node
        // Use the goal text as the task_title for the goal node
        db.run(
          'INSERT INTO nodes (tree_id, parent_id, task_title, task_description, is_goal, completion_status) VALUES (?, ?, ?, ?, ?, ?)',
          [treeId, null, goal || 'Goal', '', 1, 'pending'],
          function(err) {
            if (err) {
              reject(err);
              return;
            }
            db.get('SELECT * FROM working_trees WHERE id = ?', [treeId], (err, row) => {
              if (err) reject(err);
              else resolve(row);
            });
          }
        );
      }
    );
  });
};

const updateTree = (id, name, goal) => {
  return new Promise((resolve, reject) => {
    db.run(
      'UPDATE working_trees SET name = ?, goal = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [name, goal, id],
      function(err) {
        if (err) {
          reject(err);
          return;
        }
        // Also update the goal node's task_title to match the new goal
        if (goal !== undefined) {
          db.run(
            'UPDATE nodes SET task_title = ?, updated_at = CURRENT_TIMESTAMP WHERE tree_id = ? AND is_goal = 1',
            [goal || 'Goal', id],
            function(err2) {
              if (err2) {
                console.error('Error updating goal node:', err2);
                // Don't reject, just log the error
              }
              db.get('SELECT * FROM working_trees WHERE id = ?', [id], (err, row) => {
                if (err) reject(err);
                else resolve(row);
              });
            }
          );
        } else {
          db.get('SELECT * FROM working_trees WHERE id = ?', [id], (err, row) => {
            if (err) reject(err);
            else resolve(row);
          });
        }
      }
    );
  });
};

const deleteTree = (id) => {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM working_trees WHERE id = ?', [id], (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
};

// Node operations
const getNodesByTreeId = (treeId) => {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM nodes WHERE tree_id = ? ORDER BY created_at', [treeId], (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      // Parse associated_files JSON strings and convert is_goal to boolean
      const parsedRows = rows.map(row => {
        if (row.associated_files) {
          try {
            row.associated_files = JSON.parse(row.associated_files);
          } catch (e) {
            row.associated_files = [];
          }
        } else {
          row.associated_files = [];
        }
        row.is_goal = row.is_goal === 1;
        return row;
      });
      resolve(parsedRows);
    });
  });
};

// Edge operations
const getEdgesByTreeId = (treeId) => {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM edges WHERE tree_id = ?', [treeId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const createEdge = (treeId, fromNodeId, toNodeId) => {
  return new Promise((resolve, reject) => {
    // Prevent self-loops
    if (fromNodeId === toNodeId) {
      reject(new Error('Cannot create edge from a node to itself'));
      return;
    }
    db.run(
      'INSERT INTO edges (tree_id, from_node_id, to_node_id) VALUES (?, ?, ?)',
      [treeId, fromNodeId, toNodeId],
      function(err) {
        if (err) {
          // Check if it's a duplicate edge error
          if (err.message.includes('UNIQUE constraint')) {
            reject(new Error('Edge already exists'));
          } else {
            reject(err);
          }
        } else {
          db.get('SELECT * FROM edges WHERE id = ?', [this.lastID], (err, row) => {
            if (err) reject(err);
            else resolve(row);
          });
        }
      }
    );
  });
};

const deleteEdge = (edgeId) => {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM edges WHERE id = ?', [edgeId], (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
};

const deleteEdgeByNodes = (fromNodeId, toNodeId) => {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM edges WHERE from_node_id = ? AND to_node_id = ?', [fromNodeId, toNodeId], (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
};

const createNode = (treeId, taskTitle, taskDescription, assignee, completionStatus, associatedFiles, isGoal = false) => {
  return new Promise((resolve, reject) => {
    const files = associatedFiles ? JSON.stringify(associatedFiles) : null;
    db.run(
      'INSERT INTO nodes (tree_id, parent_id, task_title, task_description, assignee, completion_status, associated_files, is_goal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [treeId, null, taskTitle, taskDescription, assignee, completionStatus || 'pending', files, isGoal ? 1 : 0],
      function(err) {
        if (err) reject(err);
        else {
          db.get('SELECT * FROM nodes WHERE id = ?', [this.lastID], (err, row) => {
            if (err) reject(err);
            else {
              if (row.associated_files) {
                row.associated_files = JSON.parse(row.associated_files);
              }
              row.is_goal = row.is_goal === 1;
              resolve(row);
            }
          });
        }
      }
    );
  });
};

const updateNode = (id, taskTitle, taskDescription, assignee, completionStatus, associatedFiles) => {
  return new Promise((resolve, reject) => {
    const files = associatedFiles ? JSON.stringify(associatedFiles) : null;
    db.run(
      'UPDATE nodes SET task_title = ?, task_description = ?, assignee = ?, completion_status = ?, associated_files = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [taskTitle, taskDescription, assignee, completionStatus, files, id],
      function(err) {
        if (err) reject(err);
        else {
          db.get('SELECT * FROM nodes WHERE id = ?', [id], (err, row) => {
            if (err) reject(err);
            else {
              if (row.associated_files) {
                row.associated_files = JSON.parse(row.associated_files);
              }
              row.is_goal = row.is_goal === 1;
              resolve(row);
            }
          });
        }
      }
    );
  });
};

const getNodeById = (id) => {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM nodes WHERE id = ?', [id], (err, row) => {
      if (err) {
        reject(err);
        return;
      }
      if (row) {
        if (row.associated_files) {
          try {
            row.associated_files = JSON.parse(row.associated_files);
          } catch (e) {
            row.associated_files = [];
          }
        } else {
          row.associated_files = [];
        }
        row.is_goal = row.is_goal === 1;
      }
      resolve(row);
    });
  });
};

const deleteNode = (id) => {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM nodes WHERE id = ?', [id], (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
};

module.exports = {
  init,
  getAllTrees,
  getTreeById,
  createTree,
  updateTree,
  deleteTree,
  getNodesByTreeId,
  getNodeById,
  createNode,
  updateNode,
  deleteNode,
  getEdgesByTreeId,
  createEdge,
  deleteEdge,
  deleteEdgeByNodes
};

