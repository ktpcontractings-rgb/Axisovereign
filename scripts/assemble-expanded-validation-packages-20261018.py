#!/usr/bin/env python3
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import hashlib, json, shutil
ROOT = Path('/home/ubuntu/exports/axi-validation-packages-2026-10-18')
PROJECT = Path('/home/ubuntu/hive-cc-recovery')
SPECS = {
 'experimental-pqc-v2': {'id':'AXI-PQC-VALIDATION-20261018-v2','gap':'expanded-validation-gaps.json','archive':'axi-experimental-pqc-validation-v2.zip','lines':{'cryptographic'},'reviewers':['archimedes']},
 'lattice-materials-v2': {'id':'AXI-LATTICE-MATERIALS-EVIDENCE-20261018-v2','gap':'expanded-qualification-gaps.json','archive':'axi-lattice-materials-evidence-v2.zip','lines':{'lattice','materials'},'reviewers':['lattice-engineer','archimedes']},
}
def sha(data): return hashlib.sha256(data).hexdigest()
def dump(path,value): path.write_text(json.dumps(value,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
def make(kind,spec):
 folder=ROOT/kind; inventory=json.loads((folder/'expanded-register-inventory.json').read_text())
 if inventory['packageId']!=spec['id'] or inventory['packageKind']!=kind or inventory['recordCount']!=len(inventory['records']): raise ValueError('inventory identity/count mismatch')
 for record in inventory['records']:
  if record['productLine'] not in spec['lines'] or record['sourceBodyIncluded'] or record['artifactBytesRetrievedForThisPackage']: raise ValueError('cross-track or source-body/byte violation')
 source_paths=['drizzle/schema.ts','server/db.ts','server/routers.ts','scripts/generate-expanded-validation-packages-20261018.ts']
 sources=[]
 for relative in source_paths:
  data=(PROJECT/relative).read_bytes(); sources.append({'sourcePath':relative,'bytes':len(data),'sha256':sha(data),'hashScope':'Current local implementation source only; raw historical content is not included or hashed here.','bytesIncludedInPackage':False})
 dump(folder/'source-file-inventory.json',{'packageId':spec['id'],'observedAtUtc':inventory['createdAtUtc'],'sources':sources,'sourcesExecuted':False,'sourceBranchProvenanceIndependentlyVerified':False})
 # Require generated request to retain intended recipients/boundary.
 request=json.loads((folder/'review-request.json').read_text())
 if request['requestedReviewerSlugs']!=spec['reviewers'] or request['actualAcknowledgmentRecorded'] or request['approvalGranted']: raise ValueError('review request identity/approval mismatch')
 members=['README.md',spec['gap'],'expanded-register-inventory.json','source-file-inventory.json','review-request.json']
 entries=[]
 for name in members:
  data=(folder/name).read_bytes()
  if not data or len(data)>12*1024*1024: raise ValueError('missing or oversized member')
  if name.endswith('.json'): json.loads(data)
  entries.append({'path':name,'bytes':len(data),'sha256':sha(data)})
 manifest={'schemaVersion':2,'packageId':spec['id'],'version':'2.0.0','packageKind':kind,'previousPackage':inventory['previousPackage'],'ownerId':inventory['ownerId'],'snapshotAtUtc':inventory['createdAtUtc'],'registerVersion':inventory['registerVersion'],'classification':'internal-only','status':'pending_independent_review','author':'Manus AI','contents':'Filtered register metadata, coverage report, proposed review request and integrity metadata only.','sourceBodiesIncluded':False,'sourceArtifactBytesRetrieved':False,'historicalDigestsRecomputed':False,'privateKeysIncluded':False,'engineeringOrPqcQualification':False,'externalReleaseAuthorized':False,'routingStatus':'keyword/product-line routing is non-authoritative and requires reviewer validation','signatureStatus':'unsigned_sha256_integrity_manifest_not_reviewer_signature','members':entries}
 dump(folder/'manifest.json',manifest)
 checks=entries+[{'path':'manifest.json','sha256':sha((folder/'manifest.json').read_bytes())}]
 (folder/'SHA256SUMS.txt').write_text(''.join(f"{e['sha256']}  {e['path']}\n" for e in checks))
 archive=ROOT/spec['archive']
 with ZipFile(archive,'w',compression=ZIP_DEFLATED,compresslevel=9) as z:
  for name in members+['manifest.json','SHA256SUMS.txt']:
   zi=ZipInfo(name,date_time=(2026,10,18,0,0,0)); zi.compress_type=ZIP_DEFLATED; zi.external_attr=0o100600 << 16; z.writestr(zi,(folder/name).read_bytes())
 with ZipFile(archive) as z:
  if z.testzip() is not None: raise ValueError('zip corrupt')
  for e in checks:
   if sha(z.read(e['path']))!=e['sha256']: raise ValueError('archive member mismatch')
 dest=PROJECT/'docs'/'validation-packages'/kind; dest.mkdir(parents=True,exist_ok=True)
 for name in members+['manifest.json','SHA256SUMS.txt']: shutil.copyfile(folder/name,dest/name)
 return {'packageId':spec['id'],'kind':kind,'archivePath':str(archive),'archiveBytes':archive.stat().st_size,'archiveSha256':sha(archive.read_bytes()),'manifestSha256':sha((folder/'manifest.json').read_bytes()),'reportSha256':sha((folder/'README.md').read_bytes()),'registerRecordCount':inventory['recordCount'],'sourceBodiesIncluded':False,'artifactBytesRetrieved':False,'independentApproval':False}
if __name__=='__main__':
 packages=[make(kind,spec) for kind,spec in SPECS.items()]
 dump(ROOT/'expanded-v2-package-build-receipt.json',{'packages':packages})
 (ROOT/'EXPANDED-V2-ARCHIVE-SHA256SUMS.txt').write_text(''.join(f"{p['archiveSha256']}  {Path(p['archivePath']).name}\n" for p in packages))
 print(json.dumps(packages,indent=2))
