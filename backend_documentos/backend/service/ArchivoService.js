const Archivos=require('../repository/ArchivoRepository');
const Plantillas=require('../repository/PlantillaRepository');
const Documentos=require('./DocumentoService');
const Storage=require('./AlmacenamientoService');
const {validarDocumento}=require('../middleware/subidas');
const {nuevaClave,assertId}=require('../utils/helpers');
const HttpError=require('../utils/HttpError');

async function subirPlantilla(id,usuario,file,descripcion){
 id=assertId(id);
 if(!await Plantillas.buscar(id))throw new HttpError(404,'Plantilla no encontrada');
 return subir({id_plantilla:id,id_usuario_subio:usuario.id_usuario},file,descripcion);
}
async function subirDocumento(id,usuario,file,descripcion){
 const doc=await Documentos.verificarPropiedad(id,usuario);
 return subir({id_documento:doc.id_documento,id_usuario_subio:usuario.id_usuario},file,descripcion);
}
async function subir(datos,file,descripcion){
 const {tipoMime,extension}=validarDocumento(file);
 if(extension==='docx'){
  try{const mammoth=require('mammoth');await mammoth.extractRawText({buffer:file.buffer});}
  catch{throw new HttpError(400,'DOCX dañado o no válido','INVALID_DOCX');}
 }
 const clave=nuevaClave('referencias',extension);
 await Storage.guardar('referencias',clave,file.buffer);
 try{return await Archivos.crear({...datos,clave_blob:clave,nombre:file.originalname,descripcion:descripcion||null,tipo_mime:tipoMime,tamano_bytes:file.size});}
 catch(e){await Storage.eliminar('referencias',clave).catch(()=>{});throw e;}
}
async function listar(query,usuario){
 if(query.plantillaId){
  if(usuario.rol!=='Administrador')throw new HttpError(403,'Solo el administrador puede listar archivos de plantillas');
  return Archivos.listarPlantilla(assertId(query.plantillaId));
 }
 if(query.documentoId){await Documentos.verificarPropiedad(query.documentoId,usuario);return Archivos.listarDocumento(assertId(query.documentoId));}
 throw new HttpError(400,'Indica plantillaId o documentoId');
}
async function autorizado(id,usuario){
 const archivo=await Archivos.buscar(assertId(id));
 if(!archivo)throw new HttpError(404,'Archivo no encontrado');
 if(archivo.id_documento)await Documentos.verificarPropiedad(archivo.id_documento,usuario);
 else if(usuario.rol!=='Administrador')throw new HttpError(403,'Archivo privado de plantilla');
 return archivo;
}
async function descargar(id,usuario){
 const archivo=await autorizado(id,usuario);
 const bytes=await Storage.leerReferencia('referencias',archivo.clave_blob);
 if(!bytes)throw new HttpError(503,'Archivo no disponible');
 return {...archivo,bytes};
}
async function eliminar(id,usuario){
 const archivo=await autorizado(id,usuario);
 await Archivos.eliminar(archivo.id_archivo);
 await Storage.eliminarReferencia('referencias',archivo.clave_blob).catch(()=>{});
 return {mensaje:'Archivo eliminado'};
}
module.exports={subirPlantilla,subirDocumento,listar,descargar,eliminar};
