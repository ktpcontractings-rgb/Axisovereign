import { describe, expect, it } from "vitest";
import { analyzeStlGeometry, STL_REVIEW_VERSION } from "./stlGeometryReview";
import { extractArtifactText } from "./rockyArtifactReview";
type V=[number,number,number];
const tetra:V[][]=[[[0,0,0],[0,1,0],[1,0,0]],[[0,0,0],[1,0,0],[0,0,1]],[[0,0,0],[0,0,1],[0,1,0]],[[1,0,0],[0,1,0],[0,0,1]]];
function binary(faces:V[][],label="synthetic fixture"){
 const b=Buffer.alloc(84+50*faces.length);b.write(label);b.writeUInt32LE(faces.length,80);
 faces.forEach((vs,i)=>{vs.flat().forEach((n,j)=>b.writeFloatLE(n,84+i*50+12+j*4));});return b;
}
function ascii(faces:V[][]){return Buffer.from(`solid sample\n${faces.map(v=>`facet normal 0 0 0\nouter loop\n${v.map(p=>`vertex ${p.join(' ')}`).join('\n')}\nendloop\nendfacet`).join('\n')}\nendsolid sample\n`);}
describe("bounded non-executing STL identification",()=>{
 it("identifies a closed tetrahedron without inferring units or topology family",()=>{
  const g=analyzeStlGeometry(binary(tetra));
  expect(g).toMatchObject({parserVersion:STL_REVIEW_VERSION,encoding:"binary-little-endian",parseStatus:"success",triangleCount:4,exactUniqueVertexCount:4,
   edgeCount:6,edgeConnectedComponentCount:1,vertexConnectedComponentCount:1,boundaryEdgeCount:0,nonManifoldEdgeCount:0,nonManifoldVertexCount:0,
   degenerateFacetCount:0,duplicateFacetCount:0,combinatoriallyWatertight:true,consistentlyWound:true,eulerCharacteristic:2,units:"unknown",designMapping:"unestablished",geometryRepairPerformed:false});
  expect(g).toHaveProperty("rawCoordinateBounds",{min:[0,0,0],max:[1,1,1],extent:[1,1,1]});
  if(g.parseStatus==='success')expect(g.signedVolumeRawCubedUnits).toBeCloseTo(1/6);
 });
 it("parses ASCII and binary equivalently including a binary solid header",()=>{
  const a=analyzeStlGeometry(ascii(tetra));const b=analyzeStlGeometry(binary(tetra,"solid not ASCII"));
  expect(a).toMatchObject({encoding:"ascii",triangleCount:4,exactUniqueVertexCount:4,combinatoriallyWatertight:true});
  expect(b.encoding).toBe("binary-little-endian");
 });
 it("detects boundaries, duplicates, degeneracy and non-manifold incidence",()=>{
  expect(analyzeStlGeometry(binary(tetra.slice(0,1)))).toMatchObject({boundaryEdgeCount:3,combinatoriallyWatertight:false});
  const repeated=analyzeStlGeometry(binary([...tetra,tetra[0]]));
  expect(repeated).toMatchObject({duplicateFacetCount:1,nonManifoldEdgeCount:3,combinatoriallyWatertight:false});
  expect(analyzeStlGeometry(binary([[[0,0,0],[1,0,0],[2,0,0]]]))).toMatchObject({degenerateFacetCount:1,combinatoriallyWatertight:false});
 });
 it("detects inconsistent winding without correcting it",()=>{
  const faces=tetra.map(v=>v.map(x=>[...x] as V));faces[0].reverse();
  expect(analyzeStlGeometry(binary(faces))).toMatchObject({inconsistentWindingEdgeCount:3,consistentlyWound:false,geometryRepairPerformed:false,signedVolumeRawCubedUnits:null});
 });
 it("reports disconnected components and vertex-touching nonmanifold fans",()=>{
  const shifted=tetra.map(f=>f.map(v=>v.map((n,j)=>n+(j===0?3:0)) as V));
  expect(analyzeStlGeometry(binary([...tetra,...shifted]))).toMatchObject({edgeConnectedComponentCount:2,vertexConnectedComponentCount:2,combinatoriallyWatertight:true});
  const negative=tetra.map(f=>f.map(v=>v.map(n=>-n) as V));
  expect(analyzeStlGeometry(binary([...tetra,...negative]))).toMatchObject({edgeConnectedComponentCount:2,vertexConnectedComponentCount:1,nonManifoldVertexCount:1,combinatoriallyWatertight:false});
 });
 it("rejects non-finite binary coordinates without assessing mesh properties",()=>{
  const b=binary(tetra);b.writeFloatLE(NaN,96);
  expect(analyzeStlGeometry(b)).toMatchObject({parseStatus:"non-finite-coordinates-rejected",geometryAssessed:false,nonFiniteFacetCount:1});
 });
 it("rejects malformed/truncated, empty and oversize data",()=>{
  expect(()=>analyzeStlGeometry(binary(tetra).subarray(0,100))).toThrow();
  expect(()=>analyzeStlGeometry(Buffer.alloc(0))).toThrow();
  expect(()=>analyzeStlGeometry(Buffer.alloc(5*1024*1024+1))).toThrow();
  expect(()=>analyzeStlGeometry(Buffer.from('solid x facet normal 0 0 0 outer loop vertex bad 0 0 endsolid'))).toThrow();
  expect(()=>analyzeStlGeometry(Buffer.from('solid x endsolid x'))).toThrow();
 });
 it("Rocky returns only derived geometry, not raw mesh coordinates",async()=>{
  const result=await extractArtifactText(binary(tetra),"fixture.stl","model/stl",1);
  expect(result.extractionStatus).toBe("stl-geometry-identification");
  expect(result.excerpt).toBeNull();
  expect(result).toHaveProperty("geometry.triangleCount",4);
  expect(JSON.stringify(result)).not.toContain('"vertices"');
  expect((await extractArtifactText(Buffer.from('not stl'),"bad.stl","model/stl",1)).extractionStatus).toBe("unreadable-stl");
 });
});
