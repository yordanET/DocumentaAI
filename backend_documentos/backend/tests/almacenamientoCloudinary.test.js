const test=require('node:test');
const assert=require('node:assert/strict');
const Module=require('node:module');
const path=require('node:path');
const {Writable}=require('node:stream');
const {env}=require('../config/env');
env.cloudinaryCloudName='test';

const recursos=new Map();
const urls=new Map();
const cargas=[];
const descargas=[];
const cloudinary={
 uploader:{
  upload_stream(opciones,callback){
   cargas.push(opciones);
   const partes=[];
   return new Writable({
    write(parte,encoding,continuar){partes.push(Buffer.from(parte));continuar();},
    final(continuar){
     recursos.set(opciones.public_id,Buffer.concat(partes));
     const secureUrl=`https://res.cloudinary.com/test/raw/upload/v123/${opciones.public_id}`;
     urls.set(secureUrl,opciones.public_id);
     callback(null,{public_id:opciones.public_id,secure_url:secureUrl});
     continuar();
    }
   });
  },
  async destroy(id){
   recursos.delete(id);
   return {result:'ok'};
  }
 },
 utils:{
  private_download_url(id,extension,opciones){
   descargas.push({publicId:id,format:extension,type:opciones.type});
   const resourceId=extension?`${id}.${extension}`:id;
   const url=`https://cloudinary.test/${opciones.type}/${encodeURIComponent(id)}${extension?`?format=${extension}`:''}`;
   urls.set(url,resourceId);
   return url;
  }
 }
};

const cloudinaryPath=require.resolve('../config/cloudinary');
const mockedCloudinary=new Module(cloudinaryPath);
mockedCloudinary.filename=cloudinaryPath;
mockedCloudinary.loaded=true;
mockedCloudinary.exports=cloudinary;
require.cache[cloudinaryPath]=mockedCloudinary;
env.storageDriver='cloudinary';

const Storage=require('../service/AlmacenamientoService');

test('guarda y recupera en Cloudinary los JSON de plantilla como bytes',async t=>{
 const fetchOriginal=global.fetch;
 global.fetch=async url=>{
  const id=urls.get(url);
  const bytes=recursos.get(id);
  return bytes
   ?{status:200,ok:true,arrayBuffer:async()=>bytes}
   :{status:404,ok:false};
 };
 t.after(()=>{global.fetch=fetchOriginal;recursos.clear();urls.clear();});

 const clave='plantillas/plantilla-test.json';
 const estructura={campos:[{clave:'nombre',tipo:'texto'}]};
 await Storage.guardarJSON('plantillas',clave,estructura);

 assert.deepEqual(await Storage.leerJSON('plantillas',clave),estructura);
 assert.equal(cargas.at(-1).type,'private');
 assert.equal(cargas.at(-1).asset_folder,'plantillas');
 assert.equal(cargas.at(-1).use_asset_folder_as_public_id_prefix,false);
 assert.deepEqual(descargas.at(-1),{publicId:`plantillas/${clave}`,format:undefined,type:'private'});
 assert.equal(recursos.has(`plantillas/${clave}`),true);

 await Storage.eliminar('plantillas',clave);
 assert.equal(await Storage.leer('plantillas',clave),null);
});

test('puede leer borradores cargados anteriormente como authenticated',async t=>{
 const fetchOriginal=global.fetch;
 const clave='borradores/1/anterior.json';
 const id=`documentos/${clave}`;
 const contenido=Buffer.from('{"contenido":"borrador anterior"}');
 recursos.set(id,contenido);
 global.fetch=async url=>{
  if(url.includes('/private/'))return {status:404,ok:false};
  const claveRecurso=urls.get(url);
  const bytes=recursos.get(claveRecurso);
  return bytes
   ?{status:200,ok:true,arrayBuffer:async()=>bytes}
   :{status:404,ok:false};
 };
 t.after(()=>{global.fetch=fetchOriginal;recursos.clear();urls.clear();descargas.length=0;});

 assert.deepEqual(await Storage.leerJSON('documentos',clave),{contenido:'borrador anterior'});
 assert.deepEqual(descargas.slice(-2).map(item=>item.type),['private','authenticated']);
});

test('coloca nuevos borradores en la carpeta visible documentos de Cloudinary',async t=>{
 const clave='borradores/1/borrador-test.json';
 t.after(()=>{recursos.clear();urls.clear();});

 await Storage.guardarJSON('documentos',clave,{contenido:'prueba'});

 assert.equal(cargas.at(-1).asset_folder,'documentos');
 assert.equal(cargas.at(-1).use_asset_folder_as_public_id_prefix,false);
 assert.equal(cargas.at(-1).public_id,`documentos/${clave}`);
});

test('falla explícitamente si la lectura de Cloudinary no es exitosa',async t=>{
 const fetchOriginal=global.fetch;
 global.fetch=async()=>({status:503,ok:false});
 t.after(()=>{global.fetch=fetchOriginal;});

 await assert.rejects(
  Storage.leer('plantillas','plantillas/no-disponible.json'),
  /Cloudinary \(HTTP 503\)/
 );
});

test('guarda, lee y elimina la plantilla mediante su URL de Cloudinary',async t=>{
 const fetchOriginal=global.fetch;
 global.fetch=async url=>{
  const id=urls.get(url);
  const bytes=recursos.get(id);
  return bytes
   ?{status:200,ok:true,arrayBuffer:async()=>bytes}
   :{status:404,ok:false};
 };
 t.after(()=>{global.fetch=fetchOriginal;recursos.clear();urls.clear();});

 const clave='plantillas/url-test.json';
 const estructura={campos:[{clave:'contrato',tipo:'texto'}]};
 const url=await Storage.guardarJSONReferencia('plantillas',clave,estructura);

 assert.equal(url,'https://res.cloudinary.com/test/raw/upload/v123/plantillas/plantillas/url-test.json');
 assert.equal(cargas.at(-1).asset_folder,'plantillas');
 assert.equal(recursos.has(`plantillas/${clave}`),true);
 assert.deepEqual(await Storage.leerJSONReferencia('plantillas',url),estructura);

 await Storage.eliminarReferencia('plantillas',url);
 assert.equal(await Storage.leerJSONReferencia('plantillas',url),null);
});

test('guarda, lee y elimina el archivo original mediante su URL de Cloudinary',async t=>{
 const fetchOriginal=global.fetch;
 global.fetch=async url=>{
  const id=urls.get(url);
  const bytes=recursos.get(id);
  return bytes
   ?{status:200,ok:true,arrayBuffer:async()=>bytes}
   :{status:404,ok:false};
 };
 t.after(()=>{global.fetch=fetchOriginal;recursos.clear();urls.clear();});

 const clave='referencias/plantilla.pdf';
 const contenido=Buffer.from('%PDF-1.4 archivo de plantilla');
 const url=await Storage.guardarArchivoReferencia('referencias',clave,contenido);

 assert.equal(url,'https://res.cloudinary.com/test/raw/upload/v123/referencias/referencias/plantilla.pdf');
 assert.equal(cargas.at(-1).asset_folder,'referencias');
 assert.deepEqual(await Storage.leerReferencia('referencias',url),contenido);

 await Storage.eliminarReferencia('referencias',url);
 assert.equal(await Storage.leerReferencia('referencias',url),null);
});

test('usa una descarga firmada cuando Cloudinary devuelve 401 para una referencia',async t=>{
 const fetchOriginal=global.fetch;
 global.fetch=async url=>{
  if(urls.has(url)&&url.includes('res.cloudinary.com'))return {status:401,ok:false};
  const id=urls.get(url);
  const bytes=recursos.get(id);
  return bytes
   ?{status:200,ok:true,arrayBuffer:async()=>bytes}
   :{status:404,ok:false};
 };
 t.after(()=>{global.fetch=fetchOriginal;recursos.clear();urls.clear();descargas.length=0;});

 const estructura={campos:[{clave:'nombre',tipo:'texto'}]};
 const urlPlantilla=await Storage.guardarJSONReferencia('plantillas','plantillas/restringida.json',estructura);
 const contenido=Buffer.from('%PDF-1.4 archivo de referencia');
 const urlArchivo=await Storage.guardarArchivoReferencia('referencias','referencias/restringida.pdf',contenido);

 assert.deepEqual(await Storage.leerJSONReferencia('plantillas',urlPlantilla),estructura);
 assert.deepEqual(await Storage.leerReferencia('referencias',urlArchivo),contenido);
 assert.deepEqual(descargas.slice(-2).map(descarga=>descarga.type),['upload','upload']);
});
