package com.axisovereign.rocky;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Persistent, user-visible Rocky relay. It polls only for bounded owner requests. */
public final class RockyPollingService extends Service {
    private static final String CHANNEL_ID = "rocky_relay";
    private static final int NOTIFICATION_ID = 2401;
    private static final String PREVIEW = "https://3000-ii0q4g0zox95bgakbor55-e9810cb5.us1.manus.computer";
    private static final String STABLE = "https://hiveccrecov-kx7skx3g.manus.space";
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private volatile boolean running;
    private LocalIndex index;
    private TokenVault tokens;

    @Override public void onCreate() {
        super.onCreate();
        index = new LocalIndex(this); tokens = new TokenVault(this);
        createChannel();
        startForeground(NOTIFICATION_ID, notification("Rocky relay is available for owner requests"));
        running = true;
        work.execute(this::pollLoop);
    }

    private void pollLoop() {
        while (running) {
            try {
                String token = tokens.get(), server = tokens.getServer();
                if (token != null && validServer(server) && android.os.Environment.isExternalStorageManager() && index.count() > 0) {
                    JSONObject response = request(server, "GET", "/api/phone/poll", null, token);
                    if (!response.isNull("job")) {
                        JSONObject job = response.getJSONObject("job");
                        if ("artifact".equals(job.optString("kind"))) {
                            File file = index.indexedFile(job.getString("relativePath"));
                            uploadIndexedFile(server, token, job.getString("id"), file);
                        } else if ("search".equals(job.optString("kind"))) {
                            JSONArray hits = index.search(job.getString("keyword"));
                            request(server, "POST", "/api/phone/result", new JSONObject().put("requestId", job.getString("id")).put("matches", hits), token);
                        }
                    }
                }
            } catch (Exception ignored) { /* availability is reported by the server heartbeat; never retry a file blindly */ }
            try { Thread.sleep(3_000); } catch (InterruptedException ignored) { Thread.currentThread().interrupt(); return; }
        }
    }

    private Notification notification(String text) {
        return new Notification.Builder(this, CHANNEL_ID).setContentTitle("Rocky File Finder").setContentText(text)
            .setSmallIcon(android.R.drawable.stat_notify_sync_noanim).setOngoing(true).build();
    }
    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Rocky owner relay", NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }
    private boolean validServer(String server) { return PREVIEW.equals(server) || STABLE.equals(server); }

    private void uploadIndexedFile(String server, String token, String requestId, File file) throws Exception {
        if (!validServer(server) || !requestId.matches("[a-fA-F0-9-]{36}") || file.length() < 1 || file.length() > 5L * 1024L * 1024L) throw new SecurityException("Invalid one-file request.");
        HttpURLConnection conn = (HttpURLConnection) new URL(server + "/api/phone/artifact/" + requestId).openConnection();
        conn.setInstanceFollowRedirects(false); conn.setConnectTimeout(8_000); conn.setReadTimeout(30_000); conn.setRequestMethod("POST");
        conn.setRequestProperty("Authorization", "Bearer " + token); conn.setRequestProperty("Content-Type", "application/octet-stream"); conn.setDoOutput(true); conn.setFixedLengthStreamingMode(file.length());
        try (InputStream input = new FileInputStream(file); OutputStream output = conn.getOutputStream()) {
            byte[] buffer = new byte[32_768]; int size; while ((size = input.read(buffer)) != -1) output.write(buffer, 0, size);
        } finally { conn.disconnect(); }
    }

    private JSONObject request(String server, String method, String path, JSONObject body, String token) throws Exception {
        if (!validServer(server)) throw new SecurityException("Unrecognized Axi-Sovereign server");
        HttpURLConnection conn = (HttpURLConnection) new URL(server + path).openConnection();
        conn.setInstanceFollowRedirects(false); conn.setConnectTimeout(8_000); conn.setReadTimeout(12_000); conn.setRequestMethod(method); conn.setRequestProperty("Accept", "application/json");
        if (token != null) conn.setRequestProperty("Authorization", "Bearer " + token);
        try {
            if (body != null) { conn.setDoOutput(true); conn.setRequestProperty("Content-Type", "application/json"); byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8); if (bytes.length > 20_000) throw new SecurityException("Result exceeds bound"); try (OutputStream out = conn.getOutputStream()) { out.write(bytes); } }
            if (conn.getResponseCode() != 200) throw new IllegalStateException("HTTP " + conn.getResponseCode());
            try (InputStream input = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) { byte[] buffer = new byte[4096]; int count; while ((count = input.read(buffer)) != -1) { if (out.size() + count > 30_000) throw new SecurityException("Response exceeds bound"); out.write(buffer, 0, count); } return new JSONObject(out.toString(StandardCharsets.UTF_8.name())); }
        } finally { conn.disconnect(); }
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) { return START_STICKY; }
    @Override public void onDestroy() { running = false; work.shutdownNow(); if (index != null) index.close(); super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
