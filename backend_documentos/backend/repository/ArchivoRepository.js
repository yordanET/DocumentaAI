const {pool}=require('../config/db');
const buscar=async (id,db=pool) => (await db.execute('SELECT * FROM archivos_referencia WHERE id_archivo=?',[id]))[0][0]||null;
const listarPlantilla=async id => (await pool.execute('SELECT * FROM archivos_referencia WHERE id_plantilla=? ORDER BY fecha_subida DESC',[id]))[0];
const listarDocumento=async (id,db=pool) => (await db.execute('SELECT * FROM archivos_referencia WHERE id_documento=? ORDER BY fecha_subida DESC',[id]))[0];
const crear=async (data,db=pool)=>{
 const [r]=await db.execute('INSERT INTO archivos_referencia (id_plantilla,id_documento,id_usuario_subio,nombre,descripcion,clave_blob,tipo_mime,tamano_bytes) VALUES (?,?,?,?,?,?,?,?)',[
 data.id_plantilla||null,data.id_documento||null,data.id_usuario_subio,data.nombre,data.descripcion||null,data.clave_blob,data.tipo_mime,data.tamano_bytes]);return buscar(r.insertId,db);
};
const eliminar=async id=>pool.execute('DELETE FROM archivos_referencia WHERE id_archivo=?',[id]);
const eliminarPorDocumento=async(id,db=pool)=>db.execute('DELETE FROM archivos_referencia WHERE id_documento=?',[id]);
module.exports={buscar,listarPlantilla,listarDocumento,crear,eliminar,eliminarPorDocumento};
