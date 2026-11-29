const Plantillas=require('../repository/PlantillaRepository');
const Tipos=require('../repository/TipoDocumentoRepository');
const Archivos=require('../repository/ArchivoRepository');
const Storage=require('./AlmacenamientoService');
const {transaction}=require('../config/db');
const {nuevaClave,assertId}=require('../utils/helpers');
const {validarDocumento}=require('../middleware/subidas');
const HttpError=require('../utils/HttpError');

async function extraerContenido(file,extension){
 if(extension==='docx'){
  const mammoth=require('mammoth');
  try{
   return (await mammoth.extractRawText({buffer:file.buffer})).value.trim();
  }catch{
   throw new HttpError(400,'DOCX dañado o no válido','INVALID_DOCX');
  }
 }
 const {PDFParse}=require('pdf-parse');
 let parser;
 try{
  parser=new PDFParse({data:file.buffer});
  return (await parser.getText()).text.trim();
 }catch{
  throw new HttpError(400,'PDF dañado o no válido','INVALID_PDF');
 }finally{
  if(parser)await parser.destroy();
 }
}

async function listar(query,admin){return Plantillas.listar({inactivas:admin&&query.inactivas==='true',tipoId:query.tipo?assertId(query.tipo):undefined});}
async function leer(id,admin){
 const p=await Plantillas.buscar(assertId(id));
 if(!p||(p.estado!=='activa'&&!admin))throw new HttpError(404,'Plantilla no encontrada');
 const estructura=await Storage.leerJSONReferencia('plantillas',p.clave_blob);
 if(!estructura)throw new HttpError(503,'Contenido de plantilla no disponible','BLOB_MISSING');
 return {...p,estructura};
}
async function crear(data,usuario,file){
 const {tipoMime,extension}=validarDocumento(file);
 if(!['pdf','docx'].includes(extension))throw new HttpError(400,'La plantilla debe ser un archivo PDF o DOCX','INVALID_TEMPLATE_FILE');
 const contenidoManual=data.estructura.contenido_base||'';
 const contenidoBaseManual=contenidoManual.trim().length>0;
 const contenidoExtraido=contenidoBaseManual?'':await extraerContenido(file,extension);
 if(contenidoExtraido.length>100000)throw new HttpError(400,'El texto extraído supera el límite de 100 000 caracteres; reduce el contenido base manualmente','CONTENT_TOO_LONG');
 const estructura={
  ...data.estructura,
  contenido_base:contenidoBaseManual?contenidoManual:contenidoExtraido
 };
 const tipo=await Tipos.buscar(data.id_tipo_documento);
 if(!tipo||tipo.estado!=='activo')throw new HttpError(400,'Tipo de documento no disponible');
 const clave=nuevaClave('plantillas');
 const claveArchivo=nuevaClave('referencias',extension);
 let referenciaPlantilla,referenciaArchivo;
 try{
  referenciaPlantilla=await Storage.guardarJSONReferencia('plantillas',clave,estructura);
  referenciaArchivo=await Storage.guardarArchivoReferencia('referencias',claveArchivo,file.buffer);
  return await transaction(async db=>{
   const plantilla=await Plantillas.crear({...data,estructura,id_creador:usuario.id_usuario,clave_blob:referenciaPlantilla},db);
   await Archivos.crear({
    id_plantilla:plantilla.id_plantilla,
    id_usuario_subio:usuario.id_usuario,
    nombre:file.originalname,
    descripcion:'Archivo original de la plantilla',
    clave_blob:referenciaArchivo,
    tipo_mime:tipoMime,
    tamano_bytes:file.size
   },db);
   return {...plantilla,contenido_base_extraido:!contenidoBaseManual&&contenidoExtraido.length>0};
  });
 }catch(error){
  const eliminaciones=await Promise.allSettled([
   ...(referenciaArchivo?[Storage.eliminarReferencia('referencias',referenciaArchivo)]:[]),
   ...(referenciaPlantilla?[Storage.eliminarReferencia('plantillas',referenciaPlantilla)]:[])
  ]);
  const fallos=eliminaciones.filter(resultado=>resultado.status==='rejected').map(resultado=>resultado.reason);
  if(fallos.length)throw new AggregateError([error,...fallos],'No se pudo crear la plantilla ni limpiar los archivos subidos');
  throw error;
 }
}
async function editar(id,data){
 id=assertId(id);
 const actual=await Plantillas.buscar(id);
 if(!actual)throw new HttpError(404,'Plantilla no encontrada');
 if(data.id_tipo_documento){const tipo=await Tipos.buscar(data.id_tipo_documento);if(!tipo)throw new HttpError(400,'Tipo no existe');}
 let referencia;
 if(data.estructura){
  const clave=nuevaClave('plantillas');
  referencia=await Storage.guardarJSONReferencia('plantillas',clave,data.estructura);
 }
 try{
  const plantilla=await Plantillas.actualizar(id,{...data,estructura:undefined, ...(referencia?{clave_blob:referencia}:{})});
  if(referencia&&actual.clave_blob)await Storage.eliminarReferencia('plantillas',actual.clave_blob).catch(()=>{});
  return plantilla;
 }
 catch(e){if(referencia)await Storage.eliminarReferencia('plantillas',referencia).catch(()=>{});throw e;}
}
async function desactivar(id){return editar(id,{estado:'inactiva'});}
module.exports={listar,leer,crear,editar,desactivar};
