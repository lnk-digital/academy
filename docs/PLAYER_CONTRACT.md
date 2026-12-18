# LNK Player API Contract

Standardized contract between the Web Client, Cloudflare Workers API, and **LNK Player** (Flutter desktop/mobile app).

## Overview

1. Student clicks "Watch Lecture" on the Web app.
2. Web calls `POST /api/player/launch` to obtain a short-lived (60s), one-time `token` and a deep link (`secureplayer://play?token=...&api=...`).
3. OS opens `LNK Player`, which immediately calls `POST /api/player/handshake` (on the `api` origin from the deep link) with `{ token, device_id }`.
4. API validates the one-time token, enforces **Single-Device Binding** (on the native app only, never on web browsing), generates an R2 presigned GET URL, marks lecture attendance, and returns playback + watermark data.

---

## 1. `POST /api/player/launch`

**Caller:** Authenticated Web Client  
**Auth:** Bearer JWT (Student / Teacher / Supervisor / Admin)

### Request Body
```json
{
  "lectureId": "lec_01J..."
}
```

### Server Checks
1. Verify authenticated user session.
2. Load `lecture` by `lectureId`. Return `404` if not found.
3. Access check: user must have an **active subscription** covering the lecture's course/group, **OR** `lecture.isFree === true` (or user is staff with access). Otherwise return `403`.
4. Generate a cryptographically random one-time `token` (stored with `userId`, `lectureId`, `expiresAt = now + 60s`, `usedAt = null`).
5. Resolve `apiBaseUrl` from `env.PUBLIC_API_URL` (if configured) or `new URL(req.url).origin`.

### Response (`200 OK`)
```json
{
  "token": "lnk_lt_...",
  "launchToken": "lnk_lt_...",
  "expiresInSeconds": 60,
  "deepLink": "secureplayer://play?token=lnk_lt_...&api=https%3A%2F%2Fapi.example.com"
}
```

---

## 2. `POST /api/player/handshake` (Alias: `POST /api/player/exchange`)

**Caller:** LNK Player (Flutter App)  
**Auth:** None (authenticated via one-time `token`)

### Request Body
```json
{
  "token": "lnk_lt_...",
  "device_id": "hw-uuid-or-fingerprint"
}
```
*(Note: `deviceId` camelCase and optional `deviceInfo` are also accepted for backward compatibility.)*

### Server Checks & Side Effects
1. Validate `token` exists, `usedAt === null`, and `expiresAt > now`. Immediately mark `usedAt = now` (one-time use; reject replay with `401 INVALID_OR_EXPIRED_TOKEN`).
2. **Single-Device Binding (App Only):**
   - If `user.boundDeviceId` is `null`: bind `user.boundDeviceId = deviceId`.
   - If `user.boundDeviceId !== null` and `user.boundDeviceId !== deviceId`: reject with `403` (`DEVICE_MISMATCH`) and human-readable message instructing the student to contact administration to unbind their previous device.
3. **Auto-Attendance:** Insert lecture attendance record for `(userId, lectureId)` with timestamp.
4. **Media Signing:** Generate a time-limited R2 Presigned `GET` URL for `lecture.videoKey` using `r2-signer.ts`.

### Response (`200 OK`)
```json
{
  "signed_video_url": "https://<account>.r2.cloudflarestorage.com/...",
  "expires_in": 14400,
  "lecture_title": "المحاضرة الأولى: المقدمة",
  "watermark_text": "أحمد محمد | +201000000000",
  "allow_offline": true,
  "signedUrl": "https://<account>.r2.cloudflarestorage.com/...",
  "streamUrl": "https://<account>.r2.cloudflarestorage.com/...",
  "streamExpiresInSeconds": 14400,
  "watermark": {
    "name": "أحمد محمد",
    "phone": "+201000000000",
    "userId": "usr_01J..."
  },
  "lectureMeta": {
    "id": "lec_01J...",
    "title": "المحاضرة الأولى: المقدمة",
    "courseTitle": "أساسيات البرمجة",
    "groupTitle": "المجموعة الأولى"
  }
}
```

### Error Responses
Error responses include top-level `{ code, message }` (alongside `error: { code, message }`):
- `400 VALIDATION_ERROR`: Missing/invalid payload fields.
- `401 INVALID_OR_EXPIRED_TOKEN`: Token missing, expired (>60s), or already consumed.
- `403 DEVICE_MISMATCH`: Account is bound to a different device.
- `403 SUBSCRIPTION_REQUIRED`: Access revoked before handshake.

---

## 3. `POST /api/admin/users/:id/unbind-device`

**Caller:** Admin or Supervisor (Web Dashboard)  
**Auth:** Bearer JWT with `admin` or `supervisor` role

### Request Body (Optional)
```json
{
  "reason": "الطالب قام بتغيير الهاتف"
}
```

### Server Side Effects
1. Verify caller role is `admin` or `supervisor`.
2. Load target user `:id`. Return `404` if not found.
3. Reset `boundDeviceId = null`, `boundDeviceInfo = null`, `boundAt = null`.
4. Write a **human-readable audit log entry** (e.g., `"قام المشرف <actorName> بفك ارتباط جهاز الطالب <targetName>"`).

### Response (`200 OK`)
```json
{
  "success": true,
  "userId": "usr_01J...",
  "message": "تم فك ارتباط الجهاز بنجاح"
}
```
