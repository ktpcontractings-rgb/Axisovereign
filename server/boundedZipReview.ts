import { inflateRawSync } from "node:zlib";

export const ZIP_REVIEW_VERSION = "axi-bounded-zip-review/1.0.0";
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_ENTRIES = 100;
export class ZipReviewError extends Error {}
export function zipCrc32(bytes: Buffer) {
  let crc=0xffffffff;
  for(const b of bytes){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function requireCondition(ok:boolean,reason:string):asserts ok {if(!ok)throw new ZipReviewError(reason);}
/** Internal buffers only: never write archive members to disk or execute their contents. */
export function readBoundedZip(bytes: Buffer) {
 requireCondition(bytes.length>=22&&bytes.length<=MAX_BYTES,"ZIP byte bound exceeded or empty/truncated input.");
 let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-22-65535);i--){
  if(bytes.readUInt32LE(i)===0x06054b50&&i+22+bytes.readUInt16LE(i+20)===bytes.length){end=i;break;}
 }
 requireCondition(end>=0,"ZIP end directory missing.");
 const count=bytes.readUInt16LE(end+10),size=bytes.readUInt32LE(end+12),start=bytes.readUInt32LE(end+16);
 requireCondition(bytes.readUInt16LE(end+4)===0&&bytes.readUInt16LE(end+6)===0&&bytes.readUInt16LE(end+8)===count,"Multi-disk ZIP unsupported.");
 requireCondition(count>0&&count<=MAX_ENTRIES&&count!==0xffff&&size!==0xffffffff&&start!==0xffffffff,"Entry bound or ZIP64 unsupported.");
 requireCondition(start+size===end,"Central directory bounds invalid.");
 let pos=start,total=0;const names=new Set<string>();
 const descriptors=[] as {name:string;directory:boolean;method:number;flags:number;crc:number;compressed:number;uncompressed:number;offset:number;dataStart:number;dataEnd:number}[];
 for(let i=0;i<count;i++){
  requireCondition(pos+46<=end&&bytes.readUInt32LE(pos)===0x02014b50,"Invalid central entry.");
  const flags=bytes.readUInt16LE(pos+8),method=bytes.readUInt16LE(pos+10),crc=bytes.readUInt32LE(pos+16),compressed=bytes.readUInt32LE(pos+20),uncompressed=bytes.readUInt32LE(pos+24);
  const n=bytes.readUInt16LE(pos+28),extra=bytes.readUInt16LE(pos+30),comment=bytes.readUInt16LE(pos+32),disk=bytes.readUInt16LE(pos+34),offset=bytes.readUInt32LE(pos+42);
  requireCondition(pos+46+n+extra+comment<=end&&n>0&&n<=512,"Entry name/directory bounds invalid.");
  const rawName=bytes.subarray(pos+46,pos+46+n),name=rawName.toString("utf8");
  requireCondition(!name.includes("\ufffd")&&!name.includes("\0")&&!/[\\\x00-\x1f\x7f]/.test(name)&&!name.startsWith("/")&&!/^[A-Za-z]:/.test(name)&&!name.split("/").some(x=>x===".."||x==="."),"Unsafe ZIP path.");
  requireCondition(!names.has(name),"Duplicate ZIP member name.");names.add(name);
  requireCondition((flags&~0x0808)===0&&(method===0||method===8)&&disk===0,"Encrypted/unsupported ZIP member.");
  const unixMode=(bytes.readUInt32LE(pos+38)>>>16)&0xf000;
  requireCondition(unixMode!==0xa000,"Symlink entry unsupported.");
  requireCondition(compressed!==0xffffffff&&uncompressed!==0xffffffff&&offset!==0xffffffff,"ZIP64 member unsupported.");
  total+=uncompressed;requireCondition(uncompressed<=MAX_BYTES&&total<=MAX_BYTES,"ZIP expanded-byte budget exceeded.");
  requireCondition(offset+30<=start&&bytes.readUInt32LE(offset)===0x04034b50,"Local member header missing.");
  const localNameLength=bytes.readUInt16LE(offset+26),localExtra=bytes.readUInt16LE(offset+28);
  const dataStart=offset+30+localNameLength+localExtra,dataEnd=dataStart+compressed;
  requireCondition(dataEnd<=start&&bytes.readUInt16LE(offset+6)===flags&&bytes.readUInt16LE(offset+8)===method&&localNameLength===n&&bytes.subarray(offset+30,offset+30+n).equals(rawName),"Local/central header mismatch.");
  if(!(flags&8))requireCondition(bytes.readUInt32LE(offset+14)===crc&&bytes.readUInt32LE(offset+18)===compressed&&bytes.readUInt32LE(offset+22)===uncompressed,"Local size/CRC mismatch.");
  descriptors.push({name,directory:name.endsWith("/"),method,flags,crc,compressed,uncompressed,offset,dataStart,dataEnd});
  pos+=46+n+extra+comment;
 }
 requireCondition(pos===end,"Central directory length mismatch.");
 const sorted=[...descriptors].sort((a,b)=>a.offset-b.offset);
 for(let i=1;i<sorted.length;i++)requireCondition(sorted[i].offset>=sorted[i-1].dataEnd,"Overlapping ZIP entries.");
 return descriptors.map(d=>{
  let content:Buffer;
  try {content=d.method===0?Buffer.from(bytes.subarray(d.dataStart,d.dataEnd)):inflateRawSync(bytes.subarray(d.dataStart,d.dataEnd),{maxOutputLength:Math.max(1,Math.min(MAX_BYTES,d.uncompressed))});}
  catch {throw new ZipReviewError("ZIP inflate failed or exceeded declared-byte budget.");}
  requireCondition(content.length===d.uncompressed&&zipCrc32(content)===d.crc,"ZIP member expanded size/CRC mismatch.");
  requireCondition(!d.directory||content.length===0,"Nonempty directory entry unsupported.");
  return {name:d.name,directory:d.directory,byteSize:content.length,compressedByteSize:d.compressed,compression:d.method===0?"stored":"deflate",crc32:d.crc.toString(16).padStart(8,"0"),bytes:content};
 });
}
