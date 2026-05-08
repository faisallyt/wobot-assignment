import dotenv from 'dotenv';
dotenv.config();

import http from 'http';
import app from './app';
import {connectMongo}   from './config/mongo';
import {pool} from './config/postgres';
import { startOverdueJob } from './jobs/overdue.job';
import mongoose from 'mongoose';

const PORT = process.env.PORT ?? 3000;

async function start():Promise<void>{
    await connectMongo();
    await pool.query('SELECT 1'); // Test PostgreSQL connection
    console.log('Connected to PostgreSQL');

    startOverdueJob();

    const server =http.createServer(app);

    app.listen(PORT,()=>{
        console.log(`Server is running on port ${PORT}`);
    });

    async function shutdown(signal:string):Promise<void>{
        console.log(`\n${signal} received, shutting down gracefully`);
        server.close(async()=>{
            await mongoose.disconnect();
            await pool.end();
            console.log('All connections closed, exiting now');
            process.exit(0);
        });
    }

    process.on('SIGINT',()=>shutdown('SIGINT'));
    process.on('SIGTERM',()=>shutdown('SIGTERM'));


}

start().catch((err)=>{
    console.error('Error starting server:', err);
    process.exit(1);
})