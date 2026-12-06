import {createUser,closeDB} from './db.mjs';
const [username,name]=process.argv.slice(2);let password='';for await(const chunk of process.stdin)password+=chunk;await createUser(username||'',name||'',password.replace(/\r?\n$/,''));await closeDB();console.log('Account created.');
