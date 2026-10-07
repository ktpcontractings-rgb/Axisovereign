package com.axisovereign.rocky;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.os.Environment;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.File;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.Locale;

/** Private app database. Nothing is copied to the web service until a bounded online query arrives. */
public final class LocalIndex extends SQLiteOpenHelper {
    private static final int MAX_FILES = 100_000;
    private static final int MAX_RESULTS = 20;
    public LocalIndex(Context context) { super(context, "rocky-local-index.db", null, 1); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE files(path TEXT PRIMARY KEY, name TEXT NOT NULL, bytes INTEGER NOT NULL, modified INTEGER NOT NULL)");
        db.execSQL("CREATE INDEX files_modified ON files(modified DESC)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) { throw new IllegalStateException("Index migration required"); }
    public long count() {
        try (Cursor cursor = getReadableDatabase().rawQuery("SELECT COUNT(*) FROM files", null)) {
            cursor.moveToFirst(); return cursor.getLong(0);
        }
    }
    public int rebuild() throws IOException {
        if (!Environment.isExternalStorageManager()) throw new SecurityException("All-files access is not granted.");
        File root = Environment.getExternalStorageDirectory().getCanonicalFile();
        SQLiteDatabase db = getWritableDatabase();
        ArrayDeque<File> queue = new ArrayDeque<>();
        HashSet<String> visited = new HashSet<>();
        queue.add(root);
        int files = 0;
        db.beginTransaction();
        try {
            db.execSQL("DELETE FROM files");
            while (!queue.isEmpty() && files < MAX_FILES) {
                File dir = queue.removeFirst();
                String canonical;
                try { canonical = dir.getCanonicalPath(); } catch (IOException ignored) { continue; }
                if (!canonical.equals(root.getPath()) && !canonical.startsWith(root.getPath() + File.separator)) continue;
                if (!visited.add(canonical)) continue;
                String relativeDir = canonical.substring(root.getPath().length()).toLowerCase(Locale.ROOT);
                if (relativeDir.equals("/android/data") || relativeDir.startsWith("/android/data/") ||
                    relativeDir.equals("/android/obb") || relativeDir.startsWith("/android/obb/")) continue;
                File[] children = dir.listFiles();
                if (children == null) continue;
                for (File child : children) {
                    if (files >= MAX_FILES) break;
                    if (child.isDirectory()) { queue.addLast(child); continue; }
                    if (!child.isFile()) continue;
                    String path;
                    try { path = child.getCanonicalPath(); } catch (IOException ignored) { continue; }
                    if (!path.startsWith(root.getPath() + File.separator)) continue;
                    String name = child.getName();
                    if (name.isEmpty() || name.length() > 180 || path.length() > root.getPath().length() + 512) continue;
                    String relative = path.substring(root.getPath().length() + 1);
                    db.execSQL("INSERT OR REPLACE INTO files(path,name,bytes,modified) VALUES(?,?,?,?)",
                        new Object[]{relative, name, Math.max(0, child.length()), Math.max(0, child.lastModified())});
                    files++;
                }
            }
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
        return files;
    }
    public JSONArray search(String keyword) throws JSONException {
        JSONArray hits = new JSONArray();
        if (keyword == null) return hits;
        String term = keyword.trim();
        if (term.length() < 2 || term.length() > 160) return hits;
        String escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        try (Cursor cursor = getReadableDatabase().rawQuery(
            "SELECT path,name,bytes,modified FROM files WHERE name LIKE ? ESCAPE '\\' ORDER BY modified DESC LIMIT " + MAX_RESULTS,
            new String[]{"%" + escaped + "%"})) {
            while (cursor.moveToNext()) {
                hits.put(new JSONObject().put("relativePath", cursor.getString(0)).put("name", cursor.getString(1))
                    .put("sizeBytes", cursor.getLong(2)).put("modifiedAt", cursor.getLong(3)));
            }
        }
        return hits;
    }

    /** No arbitrary server-selected path: only an indexed, accessible shared-storage regular file. */
    public File indexedFile(String relativePath) throws IOException {
        if (!Environment.isExternalStorageManager() || relativePath == null || relativePath.length() > 512 ||
            relativePath.isEmpty() || relativePath.startsWith("/") || relativePath.contains("\\") || relativePath.indexOf('\0') >= 0)
            throw new SecurityException("Invalid indexed file path.");
        for (String part : relativePath.split("/", -1))
            if (part.isEmpty() || part.equals(".") || part.equals("..")) throw new SecurityException("Invalid indexed file path.");
        try (Cursor cursor = getReadableDatabase().rawQuery("SELECT path FROM files WHERE path=? LIMIT 1", new String[]{relativePath})) {
            if (!cursor.moveToFirst()) throw new SecurityException("File was not in the local index.");
        }
        File root = Environment.getExternalStorageDirectory().getCanonicalFile();
        File file = new File(root, relativePath).getCanonicalFile();
        if (!file.getPath().startsWith(root.getPath() + File.separator) || !file.isFile() || !file.canRead() ||
            file.length() < 1 || file.length() > 5L * 1024L * 1024L)
            throw new SecurityException("Indexed file is no longer readable or exceeds 5 MB.");
        return file;
    }
}
