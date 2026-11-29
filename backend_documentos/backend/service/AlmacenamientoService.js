const fs=require('node:fs/promises');
const path=require('node:path');
const {env}=require('../config/env');
const cloudinary=require('../config/cloudinary');
const HttpError=require('../utils/HttpError');
const ROOT=path.resolve(__dirname,'../data');
let blobSDK;
function verificarClave(clave){
 if(typeof clave!=='string'||!/^([\w-]+\/)*[\w.-]+$/.test(clave)||clave.includes('..'))throw new HttpError(400,'Clave de archivo no válida','INVALID_STORAGE_KEY');
}
async function store(nombre){
 if(!blobSDK)blobSDK=await import('@netlify/blobs');
 return blobSDK.getStore({name:nombre,siteID:env.netlifySiteId,token:env.netlifyToken,region:env.netlifyRegion});
}
function publicId(nombre,clave){return `${nombre}/${clave}`;}
function publicIdDesdeUrlCloudinary(url){
 try{
  const parsed=new URL(url);
  if(parsed.protocol!=='https:'||parsed.hostname!=='res.cloudinary.com')return null;
  const partes=parsed.pathname.split('/').filter(Boolean);
  if(partes[0]!==env.cloudinaryCloudName||partes[1]!=='raw'||partes[2]!=='upload'||!/^v\d+$/.test(partes[3]||''))return null;
  const publicId=partes.slice(4).join('/');
  return publicId||null;
 }catch{return null;}
}
async function guardarCloudinary(nombre,clave,valor){
 const id=publicId(nombre,clave);
 const contenido=Buffer.isBuffer(valor)?valor:Buffer.from(valor);
 await new Promise((resolve,reject)=>{
  const stream=cloudinary.uploader.upload_stream({
   public_id:id,
   asset_folder:nombre,
   use_asset_folder_as_public_id_prefix:false,
   resource_type:'raw',
   type:'private',
   overwrite:true,
   invalidate:true
  },(error,result)=>{
   if(error)return reject(error);
   if(!result?.public_id)return reject(new Error('Cloudinary no confirmó la carga del archivo'));
   resolve();
  });
  stream.on('error',reject);
  stream.end(contenido);
 });
 return clave;
}
async function guardarJSONReferencia(nombre,clave,valor){
 verificarClave(clave);
 if(env.storageDriver!=='cloudinary'){
  await guardarJSON(nombre,clave,valor);
  return clave;
 }
 const id=publicId(nombre,clave);
 const contenido=Buffer.from(JSON.stringify(valor,null,2));
 return new Promise((resolve,reject)=>{
  const stream=cloudinary.uploader.upload_stream({
   public_id:id,
   asset_folder:nombre,
   use_asset_folder_as_public_id_prefix:false,
   resource_type:'raw',
   type:'upload',
   overwrite:true,
   invalidate:true
  },(error,result)=>{
   if(error)return reject(error);
   if(!result?.public_id||!result?.secure_url)return reject(new Error('Cloudinary no confirmó la carga de la plantilla'));
   resolve(result.secure_url);
  });
  stream.on('error',reject);
  stream.end(contenido);
 });
}
async function guardarArchivoReferencia(nombre,clave,contenido){
 verificarClave(clave);
 if(env.storageDriver!=='cloudinary'){
  await guardar(nombre,clave,contenido);
  return clave;
 }
 const id=publicId(nombre,clave);
 return new Promise((resolve,reject)=>{
  const stream=cloudinary.uploader.upload_stream({
   public_id:id,
   asset_folder:nombre,
   use_asset_folder_as_public_id_prefix:false,
   resource_type:'raw',
   type:'upload',
   overwrite:true,
   invalidate:true
  },(error,result)=>{
   if(error)return reject(error);
   if(!result?.public_id||!result?.secure_url)return reject(new Error('Cloudinary no confirmó la carga del archivo'));
   resolve(result.secure_url);
  });
  stream.on('error',reject);
  stream.end(contenido);
 });
}
async function leerCloudinary(nombre,clave){
 const id=publicId(nombre,clave);
 const opciones={resource_type:'raw',expires_at:Math.floor(Date.now()/1000)+60};
 let respuesta=await fetch(cloudinary.utils.private_download_url(id,undefined,{...opciones,type:'private'}));
 if(respuesta.status===404){
  respuesta=await fetch(cloudinary.utils.private_download_url(id,undefined,{...opciones,type:'authenticated'}));
 }
 if(respuesta.status===404)return null;
 if(!respuesta.ok)throw new Error(`No se pudo leer el archivo de Cloudinary (HTTP ${respuesta.status})`);
 return Buffer.from(await respuesta.arrayBuffer());
}
async function leerUrlCloudinary(publicId,referencia,recurso){
 let respuesta=await fetch(referencia);
 if(respuesta.status===401||respuesta.status===403){
  const url=cloudinary.utils.private_download_url(publicId,undefined,{
   resource_type:'raw',
   type:'upload',
   expires_at:Math.floor(Date.now()/1000)+60
  });
  respuesta=await fetch(url);
 }
 if(respuesta.status===404)return null;
 if(!respuesta.ok)throw new Error(`No se pudo leer ${recurso} de Cloudinary (HTTP ${respuesta.status})`);
 return Buffer.from(await respuesta.arrayBuffer());
}
async function leerJSONReferencia(nombre,referencia){
 const publicId=publicIdDesdeUrlCloudinary(referencia);
 if(!publicId){
  if(/^https?:\/\//i.test(String(referencia)))throw new HttpError(400,'URL de plantilla no válida','INVALID_STORAGE_URL');
  return leerJSON(nombre,referencia);
 }
 const contenido=await leerUrlCloudinary(publicId,referencia,'la plantilla');
 return contenido===null?null:JSON.parse(contenido.toString('utf8'));
}
async function leerReferencia(nombre,referencia){
 const publicId=publicIdDesdeUrlCloudinary(referencia);
 if(!publicId){
  if(/^https?:\/\//i.test(String(referencia)))throw new HttpError(400,'URL de archivo no válida','INVALID_STORAGE_URL');
  return leer(nombre,referencia);
 }
 return leerUrlCloudinary(publicId,referencia,'el archivo');
}
async function guardar(nombre,clave,valor){
 verificarClave(clave);
 if(env.storageDriver==='cloudinary')return guardarCloudinary(nombre,clave,valor);
 if(env.storageDriver==='netlify'){
  const s=await store(nombre);
  const data=Buffer.isBuffer(valor)?valor.buffer.slice(valor.byteOffset,valor.byteOffset+valor.byteLength):valor;
  await s.set(clave,data);
  return clave;
 }
 const carpeta=path.join(ROOT,nombre,path.dirname(clave));
 await fs.mkdir(carpeta,{recursive:true});
 await fs.writeFile(path.join(ROOT,nombre,clave),valor);
 return clave;
}
async function leer(nombre,clave){
 verificarClave(clave);
 if(env.storageDriver==='cloudinary')return leerCloudinary(nombre,clave);
 if(env.storageDriver==='netlify'){
  const contenido=await (await store(nombre)).get(clave,{type:'arrayBuffer',consistency:'strong'});
  if(contenido===null)return null;
  return Buffer.from(contenido);
 }
 try{return await fs.readFile(path.join(ROOT,nombre,clave));}
 catch(e){if(e.code==='ENOENT')return null;throw e;}
}
async function guardarJSON(nombre,clave,valor){return guardar(nombre,clave,JSON.stringify(valor,null,2));}
async function leerJSON(nombre,clave){const b=await leer(nombre,clave);return b===null?null:JSON.parse(b.toString('utf8'));}
async function eliminar(nombre,clave){
 if(!clave)return;
 verificarClave(clave);
 if(env.storageDriver==='cloudinary'){
  const id=publicId(nombre,clave);
  const resultado=await cloudinary.uploader.destroy(id,{resource_type:'raw',type:'private',invalidate:true});
  if(resultado?.result==='not found')await cloudinary.uploader.destroy(id,{resource_type:'raw',type:'authenticated',invalidate:true});
  return;
 }
 if(env.storageDriver==='netlify')return (await store(nombre)).delete(clave);
 await fs.rm(path.join(ROOT,nombre,clave),{force:true});
}
async function eliminarReferencia(nombre,referencia){
 const publicId=publicIdDesdeUrlCloudinary(referencia);
 if(!publicId){
  if(/^https?:\/\//i.test(String(referencia)))throw new HttpError(400,'URL de plantilla no válida','INVALID_STORAGE_URL');
  return eliminar(nombre,referencia);
 }
 await cloudinary.uploader.destroy(publicId,{resource_type:'raw',type:'upload',invalidate:true});
}
module.exports={guardar,leer,guardarJSON,leerJSON,guardarJSONReferencia,guardarArchivoReferencia,leerJSONReferencia,leerReferencia,eliminar,eliminarReferencia};
