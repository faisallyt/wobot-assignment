import {Pool} from 'pg';
if(
    !process.env.PG_HOST ||
    !process.env.PG_USER ||
    !process.env.PG_PASSWORD ||
    !process.env.PG_DATABASE
){
    throw new Error('PostgreSQL configuration variables are not defined in environment variables');
}

console.log('PG connecting to:', process.env.PG_HOST, process.env.PG_PORT, process.env.PG_DATABASE);

export const pool= new Pool({
    host: process.env.PG_HOST,
    port: Number(process.env.PG_PORT ?? 5432) ,
    user: process.env.PG_USER,
    password: process.env.PG_PASSWORD,
    database: process.env.PG_DATABASE,
})