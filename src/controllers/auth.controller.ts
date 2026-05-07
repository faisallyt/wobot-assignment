import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/User";

export async function register(req:Request, res:Response):Promise<void>{
    const {name,email,password}=req.body as {
        name?:string;
        email?:string;
        password?:string;
    };

    if(!name || !email || !password){
        res.status(400).json({message:'name,email and password are required'});
        return ;
    }

    const existing = await User.findOne({email});
    if(existing){
        res.status(409).json({message:'Email already  registered'});
        return;
    }

    const password_hash= await bcrypt.hash(password,12);

    const user=await User.create({name,email,password_hash});

    res.status(201).json({
        message:'User registered',
        user:{id:user._id,name:user.name,email:user.email},
    });
};

export async function login(req:Request, res:Response):Promise<void>{
    const {email,password}=req.body as {email?:string , password?:string };

    if(!email || !password){
        res.status(400).json({
            message:'email and password are required'
        });
        return;
    }

    const user= await User.findOne({email});

    if(!user){
        res.status(401).json({message:'Invalid Credentials'});
        return;
    }

    const valid= await bcrypt.compare(password,user.password_hash);

    if(!valid){
        res.status(401).json({message:'Invalid credentials'});
        return;
    }


    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET not configured');

    const token = jwt.sign(
        { userId: user._id.toString() },
        secret as string,
        { expiresIn: 60 * 60 * 24 * 7 }
    );

  res.json({ token });
}