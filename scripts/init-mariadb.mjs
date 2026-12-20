import mysql from 'mysql2/promise';
import {randomBytes} from 'node:crypto';
import {readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {resolve,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseEnv} from 'node:util';

const permissions={
 'herdr_monitor.monitor_kv':['SELECT','INSERT','UPDATE','DELETE'],
 'herdr_monitor.monitor_deleted_projects':['SELECT','INSERT'],
 'herdr_monitor.monitor_project_locks':['SELECT','INSERT','UPDATE']
};
async function checkGrants(admin,user,host){
 const [rows]=await admin.query('SHOW GRANTS FOR ?@?',[user,host]);
 for(const row of rows){
  const statement=Object.values(row)[0];
  const match=/^GRANT (.+?) ON (.+?) TO /i.exec(statement);
  const scope=match?.[2].replaceAll('`','');
  const allowed=scope==='*.*'?['USAGE']:permissions[scope];
  if(!match||!allowed||/\bWITH GRANT OPTION\b/i.test(statement)||
   !match[1].split(/,\s*/).every(privilege=>allowed.includes(privilege.toUpperCase())))
   throw Error('An existing herdr_user account has unexpected privileges; review its grants');
 }
}

async function main(){
 const envFile=resolve(process.env.HERDR_ENV_FILE||fileURLToPath(new URL('../.env',import.meta.url)));
 const existing=await readFile(envFile,'utf8').catch(error=>{
  if(error.code==='ENOENT')return '';
  throw error;
 });
 const config=parseEnv(existing);
 const host='127.0.0.1',port=Number(process.env.MARIADB_PORT||config.MARIADB_PORT||3306);
 const database='herdr_monitor',user='herdr_user';
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid MARIADB_PORT');
 if(!process.env.MARIADB_ADMIN_PASSWORD)throw Error('Set MARIADB_ADMIN_PASSWORD temporarily for schema initialization.');
 const password=config.MARIADB_USER===user&&config.MARIADB_PASSWORD
  ?config.MARIADB_PASSWORD:randomBytes(32).toString('hex');
 const admin=await mysql.createConnection({host,port,user:process.env.MARIADB_ADMIN_USER||'root',
  password:process.env.MARIADB_ADMIN_PASSWORD,charset:'utf8mb4',multipleStatements:true});

 try{
  const [[server]]=await admin.query('SELECT VERSION() AS version');
  if(!server.version.includes('MariaDB'))throw Error('The selected port is not MariaDB');
  const [accounts]=await admin.execute('SELECT Host FROM mysql.user WHERE User=?',[user]);
  if(accounts.some(account=>!['localhost','127.0.0.1'].includes(account.Host)))
   throw Error('An existing herdr_user account allows non-loopback connections; review it before provisioning');
  if(accounts.length&&(config.MARIADB_USER!==user||!config.MARIADB_PASSWORD))
   throw Error('herdr_user already exists without a password in the target .env; review existing credentials');
  for(const account of accounts)await checkGrants(admin,user,account.Host);
  await admin.query('CREATE DATABASE IF NOT EXISTS herdr_monitor CHARACTER SET utf8mb4 COLLATE utf8mb4_nopad_bin');
  await admin.query('USE herdr_monitor');
  await admin.query(await readFile(new URL('../mariadb/schema.sql',import.meta.url),'utf8'));
  // Persist the random password before creating accounts, so a partial setup can be retried.
  const values={MARIADB_HOST:host,MARIADB_PORT:String(port),MARIADB_DATABASE:database,MARIADB_USER:user,MARIADB_PASSWORD:password};
  const preserved=existing.split(/\r?\n/).filter(line=>{
   const match=/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
   return !match||!Object.hasOwn(values,match[1]);
  }).join('\n').trimEnd();
  const next=(preserved?preserved+'\n\n':'')+Object.entries(values).map(([key,value])=>key+'='+value).join('\n')+'\n';
  const temp=resolve(dirname(envFile),'.'+basename(envFile)+'-'+randomBytes(6).toString('hex'));
  try{
   await writeFile(temp,next,{encoding:'utf8',mode:0o600,flag:'wx'});
   await rename(temp,envFile);
  }catch(error){await unlink(temp).catch(()=>{});throw error}
  for(const accountHost of ['localhost','127.0.0.1']){
   await admin.query('CREATE USER IF NOT EXISTS ?@? IDENTIFIED BY ?',[user,accountHost,password]);
   for(const [scope,privileges] of Object.entries(permissions))
    await admin.query('GRANT '+privileges.join(', ')+' ON '+scope+' TO ?@?',[user,accountHost]);
   await checkGrants(admin,user,accountHost);
  }
  const client=await mysql.createConnection({host,port,user,password,database,charset:'utf8mb4'});
  try{
   for(const table of ['monitor_kv','monitor_deleted_projects','monitor_project_locks'])
    await client.query('SELECT 1 FROM ?? LIMIT 0',[table]);
  }finally{await client.end()}
  console.log('MariaDB initialized: '+database+'@'+host+':'+port+' as '+user+' (credentials saved to local .env)');
 }finally{await admin.end()}
}
// mysql2 exceptions include SQL statements, which may contain the generated password.
main().catch(error=>{
 console.error('MariaDB setup failed: '+(error.code||error.message));
 process.exitCode=1;
});
