#!/usr/bin/env python3
import hashlib
import json
from pathlib import Path

BUNDLE = Path('/home/ubuntu/exports/axi-boardroom-transcripts-internal')
OUT = BUNDLE / 'TRANSCRIPT_BYTE_HASH_MANIFEST.json'


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_text(value: str) -> str:
    return sha256_bytes(value.encode('utf-8'))

pages = []
messages = []
for path in sorted(BUNDLE.glob('boardroom_messages_*.json')):
    raw = path.read_bytes()
    document = json.loads(raw)
    rows = document[0]['rows']
    pages.append({
        'filename': path.name,
        'bytes': len(raw),
        'sha256': sha256_bytes(raw),
        'rowCount': len(rows),
    })
    for row in rows:
        content = row.get('content')
        content_text = content if isinstance(content, str) else json.dumps(content, sort_keys=True, separators=(',', ':'))
        messages.append({
            'messageId': row.get('originalMessageId', row.get('id')),
            'sessionId': row.get('originalSessionId', row.get('sessionId')),
            'createdAt': row.get('createdAt'),
            'sourcePage': path.name,
            'contentBytesUtf8': len(content_text.encode('utf-8')),
            'contentSha256': sha256_text(content_text),
        })

metadata_path = BUNDLE / 'session_and_transcript_metadata.json'
metadata_raw = metadata_path.read_bytes()
metadata = json.loads(metadata_raw)
meeting_transcripts = []
for row in metadata.get('meeting_transcripts', []):
    meeting_transcripts.append({
        'id': row.get('id'),
        'title': row.get('title'),
        'messageCount': row.get('messageCount'),
        'transcriptHashFromSource': row.get('transcriptHash'),
        'bodyBytesAvailableInRecoveredExport': False,
        'status': 'hash-and-metadata-only; body bytes unavailable',
    })

manifest = {
    'manifestVersion': '1.0',
    'classification': 'internal-only controlled historical evidence',
    'sourceBundle': {
        'directory': str(BUNDLE),
        'includedBytesAreTheHashedBytes': True,
        'note': 'Each page sha256 is computed over the exact JSON file included in this directory and ZIP. Each message contentSha256 is computed over its UTF-8 content field as represented in that JSON page.',
    },
    'summary': {
        'pageCount': len(pages),
        'messageCount': len(messages),
        'distinctMessageIds': len({m['messageId'] for m in messages}),
        'distinctSessionIds': len({m['sessionId'] for m in messages}),
        'meetingTranscriptMetadataCount': len(meeting_transcripts),
        'meetingTranscriptBodyBytesAvailable': False,
    },
    'pageFiles': pages,
    'messages': messages,
    'meetingTranscriptMetadata': meeting_transcripts,
}
OUT.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
print(json.dumps({
    'manifest': str(OUT),
    'pages': len(pages),
    'messages': len(messages),
    'meetingTranscriptMetadata': len(meeting_transcripts),
}, indent=2))
