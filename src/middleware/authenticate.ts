import {Request, Response,NextFunction} from "express";
import jwt, {JwtPayload} from "jsonwebtoken";

export function authenticate(req:Request, res:Response,next:NextFunction):void{
   const authHeader= req.headers.authorization;

   if(!authHeader?.startsWith('Bearer ')){
    res.status(401).json({message:'Missing or invalid authorization header'});
    return;
   }

   const token= authHeader.split(' ')[1];
   try{
        const secret= process.env.JWT_SECRET;
        if(!secret)throw new Error('JWT_SECRET not configured' );

        const decoded= jwt.verify(token, secret) as JwtPayload & {userId: string};
        req.user=decoded;
        next();
   }catch{
        res.status(401).json({message:'Invalid or expired token'});
   }
}