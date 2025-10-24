import {Socket} from "socket.io";
import jwt from "jsonwebtoken";
const JWT_SECRET = process.env.JWT_SECRET || "supersecretkey";

export const authenticateSocket = (socket: any, next: any)=>{
    try{
        const token = socket.handshake.auth.token;
        if(!token){
            return next(new Error("Authentication error: Token missing"));
        }
        const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string };
        socket.user = decoded;
        next();
    }catch(err){
        return next(new Error("Authentication error: Invalid or expired token"));
    }
}