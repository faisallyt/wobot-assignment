import express, {Request, Response, NextFunction} from 'express';
import cors from 'cors';
import authRoutes from "./routes/auth.routes";

const app= express();

app.use(cors());
app.use(express.json());

app.get('/health',(_req,res)=>{
    res.json({status:'ok'});
});


app.use('/api/auth',authRoutes);
app.use((err:Error,_req:Request,res:Response, _next: NextFunction)=>{
    console.error(err);
    res.status(500).json({message:'Internal Server error'});
});

export default app;