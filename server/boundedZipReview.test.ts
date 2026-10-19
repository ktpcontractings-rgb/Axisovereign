import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { readBoundedZip, zipCrc32 } from "./boundedZipReview";
import { extractArtifactText } from "./rockyArtifactReview";
async function fixture(name="notes.txt",text="units: mm; revision unknown",compression:"STORE"|"DEFLATE"="DEFLATE"){
 const zip=new JSZip();zip.file(name,text);return zip.generateAsync({type:"nodebuffer",compression});
}
describe("bounded local ZIP member review",()=>{
 it("validates stored/deflate members, CRC and exact hashes without filesystem extraction",async()=>{
  for(const compression of ["STORE","DEFLATE"] as const){const bytes=await fixture("notes.txt","units: mm",compression);const m=readBoundedZip(bytes);expect(m).toHaveLength(1);expect(m[0]).toMatchObject({name:"notes.txt",byteSize:9});expect(m[0].bytes.toString()).toBe("units: mm");}
  expect(zipCrc32(Buffer.from("123456789"))).toBe(0xcbf43926);
 });
 it("rejects traversal, absolute paths, encrypted flags and corruption",async()=>{
  await expect(fixture("../unsafe.txt").then(readBoundedZip)).rejects.toThrow("Unsafe ZIP path");
  await expect(fixture("/unsafe.txt").then(readBoundedZip)).rejects.toThrow("Unsafe ZIP path");
  const encrypted=await fixture();const central=encrypted.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));encrypted.writeUInt16LE(encrypted.readUInt16LE(central+8)|1,central+8);expect(()=>readBoundedZip(encrypted)).toThrow("Encrypted");
  const corrupt=await fixture("a.txt","payload","STORE");const start=30+corrupt.readUInt16LE(26)+corrupt.readUInt16LE(28);corrupt[start]^=1;expect(()=>readBoundedZip(corrupt)).toThrow("CRC");
  expect(()=>readBoundedZip(corrupt.subarray(0,30))).toThrow();
 });
   it("rejects decompression bombs and declared size inconsistencies before releasing members",async()=>{
  const bomb=await fixture("bomb.txt","x".repeat(25*1024*1024+1));expect(()=>readBoundedZip(bomb)).toThrow("expanded-byte budget");
  const mismatch=await fixture();const central=mismatch.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));mismatch.writeUInt32LE(1,central+24);expect(()=>readBoundedZip(mismatch)).toThrow();
 });
 it("returns bounded member metadata, hashes and local geometry with no raw mesh or nested expansion",async()=>{
  const stl=Buffer.alloc(134);stl.writeUInt32LE(1,80);stl.writeFloatLE(1,108);stl.writeFloatLE(1,124);
  const zip=new JSZip();zip.file("mesh.stl",stl);zip.file("spec.txt","Units: mm, source-provided claim only");zip.file("Dynamic_Root.py","do not disclose source");zip.file("inner.zip",await fixture());
  const result=await extractArtifactText(await zip.generateAsync({type:"nodebuffer",compression:"DEFLATE"}),"package.zip","application/zip",1);
  expect(result).toMatchObject({extractionStatus:"zip-bounded-member-review",archive:{entryCount:4,crc32Verified:true}});
  const s=JSON.stringify(result);expect(s).toContain("stl-geometry-identification");expect(s).toContain("protected-member-withheld");expect(s).toContain("nested-archive-not-expanded");expect(s).not.toContain("do not disclose source");expect(s).not.toContain('"bytes"');expect(s).not.toContain('"vertices"');
 });
 it("limits excerpts and number of content reviews",async()=>{
  const zip=new JSZip();for(let i=0;i<15;i++)zip.file(`note${i}.txt`,"ordinary ".repeat(2000));
  const r=await extractArtifactText(await zip.generateAsync({type:"nodebuffer",compression:"DEFLATE"}),"pack.zip","application/zip",1);
  expect(r).toHaveProperty("archive.reviewedMemberCount",12);
  const archive=(r as any).archive;expect(archive.members.reduce((n:number,m:any)=>n+(m.content.excerpt?.length??0),0)).toBeLessThanOrEqual(8000);
 });
});
