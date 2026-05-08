import { Request, Response } from 'express';
import { pool } from '../config/postgres';
import { User } from '../models/User';


export async function createProject(req:Request, res:Response):Promise<void>{
    const {name,description}= req.body as {name?:string; description?:string};

    //owner_id strores the mongoDB user _id as plain text - no FK to mongo , enforced at app Layer 
    const ownerId=req.user!.userId;
    if(!name){
        res.status(400).json({message:'name is required'});
        return ;
    }


    const {rows}= await pool.query(
        `INSERT INTO projects (name, description, owner_id)
        VALUES ($1, $2, $3) RETURNING *`,
        [name,description??null,ownerId]
    );

    res.status(201).json(rows[0]);

}

export async function getProjects(_req:Request,res:Response):Promise<void>{
    const {rows}=await pool.query(
        `SELECT * FROM projects ORDER BY created_at DESC`
    );

    res.json(rows);
}


export async function getProject(req:Request, res:Response):Promise<void>{
    const {id}= req.params;

    const {rows}=await pool.query(
        `SELECT * FROM projects WHERE id= $1`,
        [id]
    );

    if(rows.length===0){
        res.status(404).json({message:'Project not found'});
        return;
    }


    res.json(rows[0]);
}


export async function updateProject(req:Request,res:Response):Promise<void>{
    const {id} = req.params;
    const {name,description}=req.body as {name?:string, description?:string};


    //COALESCE keeps existing value when field is not provided in the request body 
    const {rows}= await pool.query(
        `UPDATE projects
        SET name= COALESCE($1, name), description= COALESCE($2, description)
        WHERE id=$3
        RETURNING *`,
        [name ?? null ,description ?? null , id]
    );

    if(rows.length ===0){
        res.status(404).json({message:'Project not found'});
        return ;
    }

    res.json(rows[0]);
}


export async function deleteProject(req:Request,res:Response):Promise<void>{
    const {id}= req.params;
    const userId= req.user!.userId;


    const {rows}= await pool.query(
        `SELECT owner_id from projects WHERE id =$1`,
        [id]
    );


    if(rows.length ===0){
        res.status(404).json({
            message:'Project not found'
        });

        return ;
    }


    //Only the project owner can delete -enforced here since owner_id has no DB-level user FK

    if(rows[0].owner_id !==userId){
        res.status(403).json({message:'Only the project owner can delete this project'});
        return ;
    }

    await pool.query(`DELETE FROM projects WHERE id=$1`,[id]);
    res.status(204).send();
}


export async function getProjectReport( req:Request, res:Response):Promise<void>{
    const {id}= req.params;

    const projectCheck= await pool.query(
        `SELECT * FROM projects WHERE id = $1`,
        [id]
    );

    if(projectCheck.rows.length===0){
        res.status(404).json({message:'Project not found'});
        return ;
    }


    const {rows:tasks}= await pool.query(
        `SELECT * FROM tasks WHERE project_id = $1`,
         [id]
    );

    const total = tasks.length;
    const byStatus = { todo: 0, in_progress: 0, done: 0 };
    let overdueCount = 0;

    for (const task of tasks) {
        byStatus[task.status as keyof typeof byStatus]++;
        if (task.is_overdue) overdueCount++;
    }

    const completionRate = total > 0
    ? ((byStatus.done / total) * 100).toFixed(1)
    : '0.0';

    // Only high-priority unresolved tasks need assignee hydration — keeps cross-DB calls minimal
    const highPriorityUnresolved = tasks.filter(
        (t) => t.priority === 'high' && t.status !== 'done'
    );

    const highPriorityWithAssignees = await Promise.all(
        highPriorityUnresolved.map(async (task) => {
        // Manually resolve MongoDB user from the assigned_to text field stored in PostgreSQL
        const assignee = task.assigned_to
            ? await User.findById(task.assigned_to).select('name email').lean()
            : null;

        return {
            id: task.id,
            title: task.title,
            status: task.status,
            due_date: task.due_date,
            assignee: assignee ? { name: assignee.name, email: assignee.email } : null,
        };
        })
    );

    res.json({
        project_id: id,
        total_tasks: total,
        by_status: byStatus,
        overdue_tasks: overdueCount,
        completion_rate_percent: Number(completionRate),
        high_priority_unresolved: highPriorityWithAssignees,
    });
}