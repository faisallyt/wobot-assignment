import { Request, Response } from 'express';
import { pool } from '../config/postgres';
import { User } from '../models/User';

const VALID_STATUSES = ['todo', 'in_progress', 'done'];
const VALID_PRIORITIES = ['low', 'medium', 'high'];

// Resolves a MongoDB user _id to name + email for API responses 

async function resolveAssignee(userId:string | null ):Promise<{name:string; email:string } | null>{
    if(!userId) return null; 
    
    const user= await User.findById(userId).select('name email').lean();
    if(!user) return null ;

    return { name:user.name, email:user.email};
}


export async function createTask(req:Request, res:Response):Promise<void>{
    const {projectId}=req.params;
    const {title, description,status, priority, assigned_to, due_date}=req.body as{
        title?: string;
        description?: string;
        status?: string;
        priority?: string;
        assigned_to?: string;
        due_date?: string;
    };


    if(!title){
        res.status(400).json({message:'title is required'});
        return ;
    }

      if (status && !VALID_STATUSES.includes(status)) {
        res.status(400).json({ message: `status must be one of: ${VALID_STATUSES.join(', ')}` });
        return;
    }
    if (priority && !VALID_PRIORITIES.includes(priority)) {
        res.status(400).json({ message: `priority must be one of: ${VALID_PRIORITIES.join(', ')}` });
        return;
    }

    const projectCheck=await pool.query(
        `SELECT id FROM projects WHERE id=$1`,
        [projectId]
    );

    if(projectCheck.rows.length===0){
        res.status(404).json({message:'Project not found'});
        return ;
    }

    const {rows}= await pool.query(
        `INSERT INTO tasks (project_id, title, description,status, priority, assigned_to, due_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
            projectId,
            title,
            description ?? null,
            status ?? 'todo',
            priority ?? 'medium',
            assigned_to ?? null,
            due_date ?? null,
        ]
    ); 

    const task= rows[0];
    const assignee= await resolveAssignee(task.assigned_to);

    res.status(201).json({...task,assignee});
}


export async function getTasks(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const { status, priority, assigned_to, page, limit } = req.query as Record<string, string | undefined>;

  // Build query dynamically based on which filters are provided
  const conditions: string[] = ['project_id = $1'];
  const values: unknown[] = [projectId];
  let idx = 2;

  if (status) {
    conditions.push(`status = $${idx++}`);
    values.push(status);
  }
  if (priority) {
    conditions.push(`priority = $${idx++}`);
    values.push(priority);
  }
  if (assigned_to) {
    conditions.push(`assigned_to = $${idx++}`);
    values.push(assigned_to);
  }

  const pageNum = Math.max(1, parseInt(page ?? '1', 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit ?? '10', 10)));
  const offset = (pageNum - 1) * limitNum;

  // Run count and data queries in parallel for efficiency
  const [countResult, dataResult] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) FROM tasks WHERE ${conditions.join(' AND ')}`,
      values
    ),
    pool.query(
      `SELECT * FROM tasks WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
      [...values, limitNum, offset]
    ),
  ]);

  const total = parseInt(countResult.rows[0].count, 10);

  const tasks = await Promise.all(
    dataResult.rows.map(async (task) => ({
      ...task,
      assignee: await resolveAssignee(task.assigned_to),
    }))
  );

  res.json({
    data: tasks,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
}


export async function updateTask( req:Request, res:Response):Promise<void>{
    const {taskId}=req.params;
    const {title, description, status, priority, assigned_to, due_date}= req.body as {
        title?: string;
        description?: string;
        status?: string;
        priority?: string;
        assigned_to?: string;
        due_date?: string;
    };

      if (status && !VALID_STATUSES.includes(status)) {
        res.status(400).json({ message: `status must be one of: ${VALID_STATUSES.join(', ')}` });
        return;
    }
    if (priority && !VALID_PRIORITIES.includes(priority)) {
        res.status(400).json({ message: `priority must be one of: ${VALID_PRIORITIES.join(', ')}` });
        return;
    }


    const {rows}= await pool.query(
        `UPDATE tasks
         SET
            title       = COALESCE($1, title),
            description = COALESCE($2, description),
            status      = COALESCE($3, status),
            priority    = COALESCE($4, priority),
            assigned_to = COALESCE($5, assigned_to),
            due_date    = COALESCE($6, due_date),
            updated_at  = NOW()
         WHERE id = $7
         RETURNING *`,
        [
            title ?? null,
            description ?? null,
            status ?? null,
            priority ?? null,
            assigned_to ?? null,
            due_date ?? null,
            taskId,
        ]
    );


    if (rows.length === 0) {
        res.status(404).json({ message: 'Task not found' });
        return;
    }

    const task = rows[0];
    const assignee = await resolveAssignee(task.assigned_to);
    res.json({ ...task, assignee });
    
}


export async function deleteTask(req: Request, res: Response): Promise<void> {
    const { taskId } = req.params;

    const result = await pool.query(
        `DELETE FROM tasks WHERE id = $1`,
        [taskId]
    );

    if (result.rowCount === 0) {
        res.status(404).json({ message: 'Task not found' });
        return;
    }

    res.status(204).send();
}