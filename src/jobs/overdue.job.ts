import cron from "node-cron";
import {pool} from "../config/postgres";

export function startOverdueJob():void {
     //Runs every minute for demo purpose -could be changed to '0 * * * * '(hourly) when in prod
    cron.schedule('* * * * *',async()=>{
        try{
            const result=await pool.query(
                `UPDATE tasks
                SET is_overdue=TRUE, updated_at = Now () 
                WHERE status != 'done'
                  AND due_date IS NOT NULL
                  AND due_date <= NOW ()+ INTERVAL '24 hours'
                  AND is_overdue =FALSE
                RETURNING id `
            );

            if(result.rowCount && result.rowCount>0){
                console.log(`[overdue-job] Marked ${result.rowCount} task(s) as overdue`);
            }
        }catch(err){
            console.error('[overdue-job] Error:', err);
        }
    });

    console.log('[overdue-job] Scheduled — running every minute');
}