const PDFDocument=require('pdfkit');
const {Document,Packer,Paragraph,TextRun,HeadingLevel}=require('docx');
const HttpError=require('../utils/HttpError');
async function convertir(titulo,texto,formato){
 if(formato==='docx'){
  const parrafos=texto.split(/\r?\n/).slice(0,1500).map(t=>new Paragraph({children:[new TextRun(t)]}));
  const doc=new Document({sections:[{children:[new Paragraph({text:titulo,heading:HeadingLevel.HEADING_1}),...parrafos]}]});
  return {bytes:await Packer.toBuffer(doc),tipoMime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',extension:'docx'};
 }
 if(formato==='pdf'){
  const bytes=await new Promise((resolve,reject)=>{
   const pdf=new PDFDocument({size:'A4',margin:60,info:{Title:titulo}});
   const pedazos=[];
   pdf.on('data',chunk=>pedazos.push(chunk));pdf.on('error',reject);pdf.on('end',()=>resolve(Buffer.concat(pedazos)));
   pdf.fontSize(16).text(titulo,{align:'center'}).moveDown(2);
   pdf.fontSize(11).text(texto,{align:'left',lineGap:4});pdf.end();
  });
  return {bytes,tipoMime:'application/pdf',extension:'pdf'};
 }
 throw new HttpError(400,'Formato permitido: pdf o docx','INVALID_FORMAT');
}
module.exports={convertir};
