import mysql from 'mysql2/promise';

const SLUG=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,59}$/;
const projectPrefix=slug=>'projects/'+slug+'/';
const likeEscape=value=>value.replace(/[!%_]/g,char=>'!'+char);
const likePrefix=value=>likeEscape(value)+'%';
const placeholders=keys=>keys.map(()=>'?').join(',');
const encode=value=>{
 if(typeof value==='string'){
  try{return JSON.stringify(JSON.parse(value))}catch{return JSON.stringify(value)}
 }
 return JSON.stringify(value);
};
const decode=value=>typeof value==='string'?JSON.parse(value):value;
const deleted=()=>Object.assign(Error('Monitor project was deleted'),{code:'PT410'});

export function createMariaPool(env=process.env){
 const host=env.MARIADB_HOST||'127.0.0.1',port=Number(env.MARIADB_PORT||3306);
 if(!['localhost','127.0.0.1','::1'].includes(host))throw Error('MariaDB host must be loopback');
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid MariaDB port');
 if(!env.MARIADB_USER||!env.MARIADB_PASSWORD||env.MARIADB_USER==='root')throw Error('A dedicated MariaDB user and password are required');
 return mysql.createPool({host,port,user:env.MARIADB_USER,password:env.MARIADB_PASSWORD,
  database:env.MARIADB_DATABASE||'herdr_monitor',charset:'utf8mb4',connectionLimit:10,
  timezone:'Z',jsonStrings:true});
}

async function transaction(pool,slug,operation){
 const connection=await pool.getConnection();
 try{
  await connection.beginTransaction();
  if(slug){
   await connection.execute('INSERT INTO monitor_project_locks (slug) VALUES (?) ON DUPLICATE KEY UPDATE slug=VALUES(slug)',[slug]);
  }
  const result=await operation(connection);
  await connection.commit();
  return result;
 }catch(error){
  await connection.rollback();
  throw error;
 }finally{connection.release()}
}

async function guardWrite(connection,slug,key,value){
 if(!slug)return;
 const prefix=projectPrefix(slug);
 if(key===prefix+'snapshot'){
  const [rows]=await connection.execute('SELECT 1 FROM monitor_deleted_projects WHERE slug=? AND project_key=?',[slug,value?.project?.key??null]);
  if(rows.length)throw deleted();
 }else{
  const [rows]=await connection.execute(
   'SELECT 1 FROM monitor_deleted_projects WHERE slug=? AND NOT EXISTS (SELECT 1 FROM monitor_kv WHERE `key`=?) LIMIT 1',
   [slug,prefix+'snapshot']);
  if(rows.length)throw deleted();
 }
}

export function mariaBucket(pool,{prefix='',slug=null}={}){
 const full=key=>prefix+key;
 const slugFor=key=>slug??(/^projects\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,59})\//.exec(key)?.[1]??null);
 return {
  async get(key){
   const [rows]=await pool.execute('SELECT `value` FROM monitor_kv WHERE `key`=?',[full(key)]);
   if(!rows.length)return null;
   const value=decode(rows[0].value);
   return {json:async()=>value,text:async()=>JSON.stringify(value)};
  },
  async getMany(keys){
   const unique=Array.from(new Set(keys),full);
   if(!unique.length)return new Map();
   const [rows]=await pool.query('SELECT `key`,`value` FROM monitor_kv WHERE `key` IN ('+placeholders(unique)+')',unique);
   return new Map(rows.map(row=>[row.key.slice(prefix.length),decode(row.value)]));
  },
  async put(key,value){
   const rowKey=full(key),encoded=encode(value),project=slugFor(rowKey);
   await transaction(pool,project,async connection=>{
    await guardWrite(connection,project,rowKey,decode(encoded));
    await connection.execute('INSERT INTO monitor_kv (`key`,`value`) VALUES (?,?) ON DUPLICATE KEY UPDATE `value`=VALUES(`value`),updated_at=UTC_TIMESTAMP(3)',[rowKey,encoded]);
   });
  },
  async takeUpload(key,projectKey){
   const rowKey=full(key);
   return transaction(pool,slugFor(rowKey),async connection=>{
    const [rows]=await connection.execute('SELECT `value` FROM monitor_kv WHERE `key`=? FOR UPDATE',[rowKey]);
    if(!rows.length)return undefined;
    const value=decode(rows[0].value);
    if(value?.projectKey!==projectKey)return undefined;
    await connection.execute('DELETE FROM monitor_kv WHERE `key`=?',[rowKey]);
    return value;
   });
  },
  async expireUploads(now){
   await pool.execute("DELETE FROM monitor_kv WHERE `key` LIKE ? ESCAPE '!' AND CAST(JSON_VALUE(`value`,'$.expiresAt') AS UNSIGNED) < ?",[likePrefix(full('uploads/')),now]);
  },
  async delete(key){
   const keys=(Array.isArray(key)?key:[key]).map(full);
   if(!keys.length)return;
   await pool.query('DELETE FROM monitor_kv WHERE `key` IN ('+placeholders(keys)+')',keys);
  },
  async listDocumentVersions(docPrefix){
   const [rows]=await pool.execute(
    "SELECT JSON_VALUE(`value`,'$.area') AS area,JSON_VALUE(`value`,'$.category') AS category,JSON_VALUE(`value`,'$.name') AS name,JSON_VALUE(`value`,'$.version') AS version FROM monitor_kv WHERE `key` LIKE ? ESCAPE '!' ORDER BY `key`",
    [likePrefix(full(docPrefix))]);
   return rows;
  },
  async changeDocument(key,value,expectedVersion){
   const rowKey=full(key),project=slugFor(rowKey);
   return transaction(pool,project,async connection=>{
    const [rows]=await connection.execute('SELECT `value` FROM monitor_kv WHERE `key`=? FOR UPDATE',[rowKey]);
    if(expectedVersion===null){
     if(rows.length)return false;
     await guardWrite(connection,project,rowKey,value);
     await connection.execute('INSERT INTO monitor_kv (`key`,`value`) VALUES (?,?)',[rowKey,encode(value)]);
    }else{
     if(!rows.length||decode(rows[0].value)?.version!==expectedVersion)return false;
     if(value===null)await connection.execute('DELETE FROM monitor_kv WHERE `key`=?',[rowKey]);
     else{
      await guardWrite(connection,project,rowKey,value);
      await connection.execute('UPDATE monitor_kv SET `value`=?,updated_at=UTC_TIMESTAMP(3) WHERE `key`=?',[encode(value),rowKey]);
     }
    }
    return true;
   });
  },
  async list({prefix:p='',limit=1000,suffix=''}={}){
   const bounded=Math.min(Math.max(Math.trunc(limit)||1,1),1000);
   const pattern=likePrefix(full(p))+(suffix?likeEscape(suffix):'');
   const [rows]=await pool.query("SELECT `key` FROM monitor_kv WHERE `key` LIKE ? ESCAPE '!' ORDER BY `key` LIMIT ?",[pattern,bounded]);
   return {objects:rows.map(row=>({key:row.key.slice(prefix.length)})),truncated:rows.length>=limit};
  }
 };
}

export async function deleteMariaProject(pool,slug,projectKey){
 if(!SLUG.test(slug)||typeof projectKey!=='string'||projectKey.length<1||projectKey.length>100)return 'mismatch';
 return transaction(pool,slug,async connection=>{
  const prefix=projectPrefix(slug);
  const [rows]=await connection.execute('SELECT `value` FROM monitor_kv WHERE `key`=? FOR UPDATE',[prefix+'snapshot']);
  if(!rows.length){
   const [tombstones]=await connection.execute('SELECT 1 FROM monitor_deleted_projects WHERE slug=? AND project_key=?',[slug,projectKey]);
   return tombstones.length?'deleted':'missing';
  }
  if(decode(rows[0].value)?.project?.key!==projectKey)return 'mismatch';
  await connection.execute('INSERT IGNORE INTO monitor_deleted_projects (slug,project_key) VALUES (?,?)',[slug,projectKey]);
  await connection.execute("DELETE FROM monitor_kv WHERE `key` LIKE ? ESCAPE '!'",[likePrefix(prefix)]);
  return 'deleted';
 });
}

export function mariaStorage(pool){
 const buckets=new Map();
 return {
  root:mariaBucket(pool),
  bucketFor(slug){
   if(!SLUG.test(slug))throw Error('Invalid project slug');
   if(!buckets.has(slug))buckets.set(slug,mariaBucket(pool,{prefix:projectPrefix(slug),slug}));
   return buckets.get(slug);
  },
  deleteProject:(slug,key)=>deleteMariaProject(pool,slug,key)
 };
}
