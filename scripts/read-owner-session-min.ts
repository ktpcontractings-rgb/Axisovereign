import { getDb } from '../server/db';
import { users, boardroomSessions } from '../drizzle/schema';
import { desc } from 'drizzle-orm';
(async()=>{const db=await getDb(); if(!db) throw new Error('no db'); console.log(JSON.stringify({users:await db.select({id:users.id,name:users.name,role:users.role}).from(users).limit(10),sessions:await db.select({id:boardroomSessions.id,userId:boardroomSessions.userId,title:boardroomSessions.title,isActive:boardroomSessions.isActive,updatedAt:boardroomSessions.updatedAt}).from(boardroomSessions).orderBy(desc(boardroomSessions.updatedAt)).limit(5)},null,2));})();
