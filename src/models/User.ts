import {Schema, model, Document} from "mongoose";

export interface IUser extends Document{
    name:string;
    email:string ;
    password_hash:string;
    created_at:Date;
}


const userSchema = new Schema<IUser>({
    name:{type:String, required:true},
    email:{ type:String , required:true, unique:true, lowercase:true},
    password_hash:{type:String , required:true},
    created_at: {type: Date, default:Date.now},
}); 


export const User= model<IUser>('User',userSchema);