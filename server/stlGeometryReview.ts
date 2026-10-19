import { createHash } from "node:crypto";

export const STL_REVIEW_VERSION = "axi-bounded-stl-review/1.0.0";
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_FACETS = 100_000;
type Vec3 = [number, number, number];
type Facet = { normal: Vec3; vertices: [Vec3, Vec3, Vec3] };
export class StlGeometryError extends Error {}
const vec = (values: number[]): Vec3 => [values[0], values[1], values[2]];
const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a: Vec3, b: Vec3) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const key = (v: Vec3) => v.map(n => Object.is(n,-0) ? 0 : n).join(",");
function parse(bytes: Buffer): {encoding: "binary-little-endian" | "ascii"; facets: Facet[]; binaryAttributeNonzeroCount: number} {
  if (bytes.length < 1 || bytes.length > MAX_BYTES) throw new StlGeometryError("STL exceeds the 25-MB engineering bound or is empty.");
  if (bytes.length >= 84) {
    const count = bytes.readUInt32LE(80);
    if (84 + 50 * count === bytes.length) {
      if (count < 1 || count > MAX_FACETS) throw new StlGeometryError("Binary facet count outside bounds.");
      const facets: Facet[] = [];
      let attributes = 0;
      for (let i=0; i<count; i++) {
        const offset = 84+i*50;
        const values = Array.from({length:12},(_,j)=>bytes.readFloatLE(offset+j*4));
        facets.push({normal:vec(values),vertices:[vec(values.slice(3)),vec(values.slice(6)),vec(values.slice(9))]});
        if (bytes.readUInt16LE(offset+48)!==0) attributes++;
      }
      return {encoding:"binary-little-endian",facets,binaryAttributeNonzeroCount:attributes};
    }
  }
  if ([...bytes].some(b => b===0 || b>127)) throw new StlGeometryError("Not exact-length binary STL or ASCII STL.");
  const tokens = bytes.toString("ascii").trim().split(/\s+/);
  let index=0;
  const expect = (t: string) => {if(tokens[index++]?.toLowerCase()!==t)throw new StlGeometryError(`Invalid ASCII STL structure: expected ${t}.`);};
  const number = () => {
    const t=tokens[index++];
    if(!t || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(t))throw new StlGeometryError("Invalid ASCII STL number.");
    const n=Number(t);
    if(!Number.isFinite(n))throw new StlGeometryError("ASCII numeric overflow.");
    return n;
  };
  const readVec = (): Vec3 => [number(),number(),number()];
  expect("solid");
  while(index<tokens.length && !["facet","endsolid"].includes(tokens[index].toLowerCase())) index++;
  const facets: Facet[]=[];
  while(tokens[index]?.toLowerCase()==="facet") {
    if(facets.length>=MAX_FACETS)throw new StlGeometryError("ASCII facet bound exceeded.");
    expect("facet");expect("normal");const normal=readVec();expect("outer");expect("loop");
    const vertices:Vec3[]=[];
    for(let j=0;j<3;j++){expect("vertex");vertices.push(readVec());}
    expect("endloop");expect("endfacet");facets.push({normal,vertices:vertices as [Vec3,Vec3,Vec3]});
  }
  expect("endsolid");
  // An endsolid label is data, not interpreted units, topology or executable instructions.
  while(index<tokens.length){if(["facet","solid","vertex"].includes(tokens[index++].toLowerCase()))throw new StlGeometryError("Unexpected trailing STL structure.");}
  if(!facets.length)throw new StlGeometryError("Empty ASCII mesh.");
  return {encoding:"ascii",facets,binaryAttributeNonzeroCount:0};
}
class UnionFind {
  parent:number[]; size:number[];
  constructor(n:number){this.parent=Array.from({length:n},(_,i)=>i);this.size=Array(n).fill(1);}
  find(x:number):number {while(this.parent[x]!==x){this.parent[x]=this.parent[this.parent[x]];x=this.parent[x];}return x;}
  join(a:number,b:number){a=this.find(a);b=this.find(b);if(a===b)return;if(this.size[a]<this.size[b])[a,b]=[b,a];this.parent[b]=a;this.size[a]+=this.size[b];}
}

/** Pure local identification: no repair, recentering, scaling, outside parser, material or performance assumptions. */
export function analyzeStlGeometry(bytes: Buffer) {
  const parsed=parse(bytes);
  const facets=parsed.facets;
  const vertices:Vec3[]=[];
  const vertexMap=new Map<string,number>();
  const faces:number[][]=[];
  let nonFiniteFacetCount=0,nonFiniteNormalCount=0;
  for(const f of facets){
    if(!f.normal.every(Number.isFinite))nonFiniteNormalCount++;
    if(!f.vertices.every(v=>v.every(Number.isFinite))){nonFiniteFacetCount++;continue;}
    faces.push(f.vertices.map(v=>{const k=key(v);let id=vertexMap.get(k);if(id===undefined){id=vertices.length;vertices.push(v);vertexMap.set(k,id);}return id;}));
  }
  if(nonFiniteFacetCount) return {parserVersion:STL_REVIEW_VERSION,encoding:parsed.encoding,inputSha256:createHash("sha256").update(bytes).digest("hex"),byteSize:bytes.length,
    parseStatus:"non-finite-coordinates-rejected" as const,triangleCount:facets.length,nonFiniteFacetCount,nonFiniteNormalCount,
    geometryAssessed:false,units:"unknown",designMapping:"unestablished",limitation:"Connectivity, dimensions and qualification not assessed because coordinates are non-finite."};
  const boundsMin:Vec3=[Infinity,Infinity,Infinity],boundsMax:Vec3=[-Infinity,-Infinity,-Infinity];
  for(const v of vertices)for(let j=0;j<3;j++){boundsMin[j]=Math.min(boundsMin[j],v[j]);boundsMax[j]=Math.max(boundsMax[j],v[j]);}
  const edges=new Map<string,{a:number;b:number;faces:number[];directions:number[]}>();
  const edgeComponents=new UnionFind(faces.length);
  const vertexComponents=new UnionFind(faces.length);
  const firstFaceAtVertex=new Map<number,number>();
  const links=Array.from({length:vertices.length},()=>[] as [number,number][]);
  const faceKeys=new Map<string,number>();
  let degenerateFacetCount=0,duplicateFacetCount=0,zeroNormalCount=0,normalDirectionMismatchCount=0,normalAngularDiscrepancyCount=0;
  let area=0,minDoubleArea=Infinity,maxDoubleArea=0,signedVolume=0;
  for(let i=0;i<faces.length;i++){
    const ids=faces[i], v=ids.map(id=>vertices[id]);
    const c=cross(subtract(v[1],v[0]),subtract(v[2],v[0]));
    const a=Math.hypot(...c);
    area+=a/2;minDoubleArea=Math.min(minDoubleArea,a);maxDoubleArea=Math.max(maxDoubleArea,a);
    signedVolume+=dot(v[0],cross(v[1],v[2]))/6;
    if(new Set(ids).size<3 || a===0)degenerateFacetCount++;
    const fk=[...ids].sort((a,b)=>a-b).join(",");
    if(faceKeys.has(fk))duplicateFacetCount++;else faceKeys.set(fk,i);
    const normal=facets[i].normal,norm=Math.hypot(...normal);
    if(norm===0)zeroNormalCount++;
    else if(a>0 && Number.isFinite(norm)){
      const cosine=dot(normal,c)/(norm*a);
      if(cosine<0)normalDirectionMismatchCount++;
      if(cosine<1-1e-6)normalAngularDiscrepancyCount++;
    }
    for(let j=0;j<3;j++){
      const id=ids[j],first=firstFaceAtVertex.get(id);
      if(first===undefined)firstFaceAtVertex.set(id,i);else vertexComponents.join(first,i);
      links[id].push([ids[(j+1)%3],ids[(j+2)%3]]);
      const a=ids[j],b=ids[(j+1)%3],ek=a<b?`${a},${b}`:`${b},${a}`;
      const edge=edges.get(ek);
      if(edge){edgeComponents.join(edge.faces[0],i);edge.faces.push(i);edge.directions.push(a<b?1:-1);}
      else edges.set(ek,{a:Math.min(a,b),b:Math.max(a,b),faces:[i],directions:[a<b?1:-1]});
    }
  }
  let boundaryEdgeCount=0,nonManifoldEdgeCount=0,inconsistentWindingEdgeCount=0;
  for(const e of edges.values()){
    if(e.faces.length===1)boundaryEdgeCount++;
    if(e.faces.length>2)nonManifoldEdgeCount++;
    if(e.faces.length===2 && e.directions[0]===e.directions[1])inconsistentWindingEdgeCount++;
  }
  let nonManifoldVertexCount=0;
  // A vertex link must be one cycle (interior) or one path (boundary), not disconnected fans.
  for(const link of links){
    const adjacency=new Map<number,number[]>();
    let selfLoop=false;
    for(const [a,b] of link){if(a===b)selfLoop=true;adjacency.set(a,[...(adjacency.get(a)??[]),b]);adjacency.set(b,[...(adjacency.get(b)??[]),a]);}
    const seen=new Set<number>();let components=0;
    for(const n of adjacency.keys())if(!seen.has(n)){components++;const todo=[n];seen.add(n);while(todo.length){const u=todo.pop()!;for(const v of adjacency.get(u)??[])if(!seen.has(v)){seen.add(v);todo.push(v);}}}
    const degree=[...adjacency.values()].map(v=>v.length),degree1=degree.filter(n=>n===1).length;
    const goodDegree=degree.every(n=>n===2)||(degree1===2&&degree.every(n=>n===1||n===2));
    if(selfLoop||components!==1||!goodDegree)nonManifoldVertexCount++;
  }
  const components=new Map<number,{faces:number;vertices:Set<number>;edges:Set<string>}>();
  for(let i=0;i<faces.length;i++){const r=edgeComponents.find(i);let g=components.get(r);if(!g){g={faces:0,vertices:new Set(),edges:new Set()};components.set(r,g);}g.faces++;for(const id of faces[i])g.vertices.add(id);}
  for(const [k,e] of edges){components.get(edgeComponents.find(e.faces[0]))!.edges.add(k);}
  const componentSummaries=[...components.values()].map(g=>({triangleCount:g.faces,uniqueVertexCount:g.vertices.size,edgeCount:g.edges.size,eulerCharacteristic:g.vertices.size-g.edges.size+g.faces})).sort((a,b)=>b.triangleCount-a.triangleCount);
  const combinatoriallyWatertight=boundaryEdgeCount===0&&nonManifoldEdgeCount===0&&nonManifoldVertexCount===0&&degenerateFacetCount===0&&duplicateFacetCount===0;
  const consistentlyWound=inconsistentWindingEdgeCount===0;
  return {parserVersion:STL_REVIEW_VERSION,encoding:parsed.encoding,parseStatus:"success" as const,
    inputSha256:createHash("sha256").update(bytes).digest("hex"),byteSize:bytes.length,triangleCount:faces.length,
    vertexOccurrenceCount:faces.length*3,exactUniqueVertexCount:vertices.length,
    rawCoordinateBounds:{min:boundsMin,max:boundsMax,extent:subtract(boundsMax,boundsMin)},
    units:"unknown",unitScalingApplied:false,designMapping:"unestablished",topologyFamily:"not-classified",
    nonFiniteFacetCount,nonFiniteNormalCount,degenerateFacetCount,duplicateFacetCount,
    zeroNormalCount,normalDirectionMismatchCount,normalAngularDiscrepancyCount,
    binaryAttributeNonzeroCount:parsed.binaryAttributeNonzeroCount,
    edgeCount:edges.size,boundaryEdgeCount,nonManifoldEdgeCount,nonManifoldVertexCount,inconsistentWindingEdgeCount,
    edgeConnectedComponentCount:components.size,vertexConnectedComponentCount:new Set(faces.map((_,i)=>vertexComponents.find(i))).size,
    componentSummary:componentSummaries.slice(0,20),componentSummaryTruncated:componentSummaries.length>20,
    eulerCharacteristic:vertices.length-edges.size+faces.length,
    combinatoriallyWatertight,consistentlyWound,
    surfaceAreaRawSquaredUnits:area,minDoubleFacetAreaRawSquaredUnits:minDoubleArea,maxDoubleFacetAreaRawSquaredUnits:maxDoubleArea,
    signedVolumeRawCubedUnits:combinatoriallyWatertight&&consistentlyWound?signedVolume:null,
    geometryAssessed:true,geometryRepairPerformed:false,
    limitations:["Vertices are joined by exact numeric coordinate equality; no tolerance welding, hole filling or facet removal.",
      "Watertight/manifold results are combinatorial mesh checks, not self-intersection or physical-validity certification.",
      "No self-intersection, minimum wall/strut thickness, relative density, gyroid implicit-surface fit or printability assessment.",
      "STL coordinates have no authoritative units; names and headers are not unit/design specifications.",
      "No AMIL/QRLS/IPDL mapping, material qualification, FEA, 15,000 PSI validation or manufacture is inferred."],
  };
}
