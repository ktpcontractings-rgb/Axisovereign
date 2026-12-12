package com.axisovereign.rocky;

import android.app.Activity;
import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONObject;
import org.json.JSONArray;
import java.io.File;
import java.io.FileInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.util.Date;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Owner-paired Rocky companion. The relay uses an explicit user-visible foreground service. */
public final class MainActivity extends Activity {
    private static final String PREVIEW = "https://3000-ii0q4g0zox95bgakbor55-e9810cb5.us1.manus.computer";
    private static final String STABLE = "https://hiveccrecov-kx7skx3g.manus.space";
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private LocalIndex index;
    private TokenVault tokens;
    private TextView state;
    private EditText codeField;
    private EditText nameField;
    private EditText serverField;
    private volatile boolean active = false;
    private volatile int pollGeneration = 0;

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        index = new LocalIndex(this); tokens = new TokenVault(this);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true); scroll.setBackgroundColor(Color.rgb(6, 10, 16));
        LinearLayout column = new LinearLayout(this); column.setOrientation(LinearLayout.VERTICAL);
        int pad = (int)(24 * getResources().getDisplayMetrics().density); column.setPadding(pad, pad, pad, pad);
        scroll.addView(column); setContentView(scroll);
        addText(column, "ROCKY  /  PHONE FILE FINDER", 23, 0xff46dda3);
        addText(column, "Local index • On-demand one-file retrieval • No bulk upload", 15, 0xffbecbd3);
        addText(column, "1. Grant Android's broad 'Allow access to manage all files' permission. This app only indexes accessible shared file names, paths, sizes and dates; it cannot inspect other apps' private data.", 15, 0xffd3dbe0);
        addButton(column, "Grant all-files access in Android Settings", () -> {
            try { startActivity(new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                Uri.parse("package:" + getPackageName()))); }
            catch (Exception ignored) { startActivity(new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION)); }
        });
        addButton(column, "Build or refresh LOCAL file index", () -> {
            if (!Environment.isExternalStorageManager()) { setState("Permission not granted. Open Android Settings first."); return; }
            setState("Indexing accessible shared files on this phone… Leave this app open.");
            work.execute(() -> {
                try { int files = index.rebuild(); setState("Indexed " + files + " local files. No full index was uploaded."); }
                catch (Exception e) { setState("Index failed: " + e.getClass().getSimpleName()); }
            });
        });
        addText(column, "2. On the owner-only Phone Files page of the website, create a five-minute one-time pairing code. Enter it here. A phone is never paired by GitHub login alone.", 15, 0xffd3dbe0);
        serverField = new EditText(this); serverField.setSingleLine(true); serverField.setTextColor(Color.WHITE);
        serverField.setHintTextColor(0xff808a94); serverField.setHint("Server address shown with pairing code");
        serverField.setText(tokens.getServer() == null ? PREVIEW : tokens.getServer()); column.addView(serverField);
        nameField = new EditText(this); nameField.setSingleLine(true); nameField.setText("My Android phone");
        nameField.setTextColor(Color.WHITE); nameField.setHintTextColor(0xff808a94); nameField.setHint("Device label"); column.addView(nameField);
        codeField = new EditText(this); codeField.setSingleLine(true); codeField.setTextColor(Color.WHITE);
        codeField.setHintTextColor(0xff808a94); codeField.setHint("Paste one-time pairing code"); column.addView(codeField);
        addButton(column, "Pair with my owner account", () -> {
            String code = codeField.getText().toString().trim(), name = nameField.getText().toString().trim();
            String server = serverField.getText().toString().trim();
            if (code.length() != 22 || name.isEmpty()) { setState("Enter the 22-character one-time code and a device label."); return; }
            if (!validServer(server)) { setState("Use the exact HTTPS address shown on the Axi-Sovereign pairing page."); return; }
            setState("Pairing with your website…");
            work.execute(() -> {
                try {
                    JSONObject body = new JSONObject().put("code", code).put("name", name);
                    JSONObject answer = request(server, "POST", "/api/phone/claim", body, null);
                    tokens.save(answer.getString("token"));
                    tokens.saveServer(server);
                    startRelay();
                    main.post(() -> codeField.setText(""));
                    setState("Paired. Rocky relay enabled with a persistent notification.");
                } catch (Exception e) { setState("Pairing failed. Create a fresh code and check the network."); }
            });
        });
        state = addText(column, "Not connected", 16, 0xfff2cc74);
        addText(column, "3. After pairing, Rocky can remain available through an Android foreground service with a persistent notification. Search sends at most 20 matching filenames. When you or an internal agent request one matching file, this app may read and send that one file (up to 5 MB) to your private Axi-Sovereign Vault for hash checking and bounded review. The full index stays on this phone. Unpair or stop the service to revoke local availability.", 15, 0xffb6c4cc);
        addButton(column, "Forget pairing on this phone", () -> {
            stopRelay(); tokens.clear(); setState("Pairing removed locally. Also select Unpair on the website to revoke the server token.");
        });
    }

    @Override protected void onStart() {
        super.onStart(); active = true;
        requestNotificationPermission();
        if (tokens.get() != null && tokens.getServer() != null) startRelay();
        int generation = ++pollGeneration;
        if (state != null) setState("Storage permission: " + (Environment.isExternalStorageManager() ? "granted" : "not granted") +
            " · Local pairing token: " + (tokens.get() != null ? "stored" : "not paired") +
            " · Local index: " + index.count() + " files · Checking server heartbeat…");
        schedulePoll(800, generation);
    }
    // Android can pause the unfocused app in split-screen even while its window is still visible.
    // onStop, not onPause, is the boundary for our foreground-only polling.
    @Override protected void onStop() { active = false; ++pollGeneration; super.onStop(); }
    @Override protected void onDestroy() { active = false; ++pollGeneration; work.shutdownNow(); index.close(); super.onDestroy(); }
    private void requestNotificationPermission() {
        if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 2402);
    }
    private void startRelay() {
        Intent intent = new Intent(this, RockyPollingService.class);
        if (android.os.Build.VERSION.SDK_INT >= 26) startForegroundService(intent); else startService(intent);
    }
    private void stopRelay() { stopService(new Intent(this, RockyPollingService.class)); }
    private void schedulePoll(long delayMs, int generation) {
        main.postDelayed(() -> {
            if (!active || generation != pollGeneration) return;
            String token = tokens.get();
            String server = tokens.getServer();
            if (token == null || server == null || !Environment.isExternalStorageManager() || index.count() == 0) { schedulePoll(3_500, generation); return; }
            work.execute(() -> {
                try {
                    JSONObject response = request(server, "GET", "/api/phone/poll", null, token);
                    if (!active || generation != pollGeneration) return;
                    setState("Connected to website · Last successful poll: " + DateFormat.getTimeInstance(DateFormat.MEDIUM).format(new Date()));
                    if (!response.isNull("job")) {
                        JSONObject job = response.getJSONObject("job");
                        if ("artifact".equals(job.optString("kind"))) {
                            File file = index.indexedFile(job.getString("relativePath"));
                            uploadIndexedFile(server, token, job.getString("id"), file);
                            setState("Sent one requested indexed file to the private Vault for byte verification. Full index stayed local.");
                        } else {
                            JSONArray hits = index.search(job.getString("keyword"));
                            request(server, "POST", "/api/phone/result", new JSONObject().put("requestId", job.getString("id")).put("matches", hits), token);
                            setState("Answered an owner request with " + hits.length() + " file locations; no contents sent by search.");
                        }
                    }
                } catch (Exception e) {
                    String code = e instanceof IllegalStateException && e.getMessage() != null && e.getMessage().matches("HTTP [0-9]{3}")
                        ? " (" + e.getMessage() + ")" : " (" + e.getClass().getSimpleName() + ")";
                    if (active && generation == pollGeneration) setState("Website heartbeat failed" + code + ". Check phone network and the pairing server address.");
                }
                if (active && generation == pollGeneration) schedulePoll(3_000, generation);
            });
        }, delayMs);
    }
    private boolean validServer(String server) { return PREVIEW.equals(server) || STABLE.equals(server); }
    private void uploadIndexedFile(String server, String token, String requestId, File file) throws Exception {
        if (!validServer(server) || !requestId.matches("[a-fA-F0-9-]{36}") || file.length() < 1 || file.length() > 5L * 1024L * 1024L)
            throw new SecurityException("Invalid one-file request.");
        HttpURLConnection conn = (HttpURLConnection) new URL(server + "/api/phone/artifact/" + requestId).openConnection();
        conn.setInstanceFollowRedirects(false); conn.setConnectTimeout(8_000); conn.setReadTimeout(30_000);
        conn.setRequestMethod("POST"); conn.setRequestProperty("Authorization", "Bearer " + token);
        conn.setRequestProperty("Content-Type", "application/octet-stream");
        conn.setDoOutput(true); conn.setFixedLengthStreamingMode(file.length());
        try (InputStream input = new FileInputStream(file); OutputStream output = conn.getOutputStream()) {
            byte[] buffer = new byte[32_768]; int size;
            while ((size = input.read(buffer)) != -1) output.write(buffer, 0, size);
        }
        try {
            if (conn.getResponseCode() != 200) throw new IllegalStateException("Phone import rejected");
            try (InputStream response = conn.getInputStream()) { while (response.read() != -1) { /* drain */ } }
        } finally { conn.disconnect(); }
    }
    private JSONObject request(String server, String method, String path, JSONObject body, String token) throws Exception {
        if (!validServer(server)) throw new SecurityException("Unrecognized Axi-Sovereign server");
        URL url = new URL(server + path);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setInstanceFollowRedirects(false); conn.setConnectTimeout(8_000); conn.setReadTimeout(12_000);
        conn.setRequestMethod(method); conn.setRequestProperty("Accept", "application/json");
        if (token != null) conn.setRequestProperty("Authorization", "Bearer " + token);
        try {
            if (body != null) {
                conn.setDoOutput(true); conn.setRequestProperty("Content-Type", "application/json");
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                if (bytes.length > 20_000) throw new SecurityException("Result exceeds bound");
                try (OutputStream out = conn.getOutputStream()) { out.write(bytes); }
            }
            if (conn.getResponseCode() != 200) throw new IllegalStateException("HTTP " + conn.getResponseCode());
            try (InputStream input = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[4096]; int count;
                while ((count = input.read(buffer)) != -1) {
                    if (out.size() + count > 30_000) throw new SecurityException("Response exceeds bound");
                    out.write(buffer, 0, count);
                }
                return new JSONObject(out.toString(StandardCharsets.UTF_8.name()));
            }
        } finally { conn.disconnect(); }
    }
    private TextView addText(LinearLayout parent, String text, int size, int color) {
        TextView view = new TextView(this); view.setText(text); view.setTextColor(color); view.setTextSize(size);
        view.setPadding(0, 0, 0, (int)(18 * getResources().getDisplayMetrics().density));
        parent.addView(view); return view;
    }
    private void addButton(LinearLayout parent, String text, Runnable action) {
        Button button = new Button(this); button.setText(text); button.setOnClickListener(v -> action.run()); parent.addView(button);
    }
    private void setState(String message) { main.post(() -> { if (state != null) state.setText(message); }); }
}
